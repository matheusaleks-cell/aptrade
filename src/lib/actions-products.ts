"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import { getSession } from "./auth";
import { adminAction } from "./safe-action";
import { logAudit } from "./audit";
import { channelLabel } from "./sales-channels";

// ==================== PRODUTOS DO PROJETO E RESUMO DE VENDAS ====================

/** Quem pode ver os números de um projeto: admin, o tomador dono ou um investidor com aporte nele. */
async function canViewProject(projectId: string) {
  const session = await getSession();
  if (!session) return null;
  if (session.role === "ADMIN") return session;
  const project = await prisma.fundingProject.findUnique({ where: { id: projectId }, select: { ownerId: true } });
  if (!project) return null;
  if (session.role === "PROJECT_OWNER" && project.ownerId === session.id) return session;
  if (session.role === "INVESTOR") {
    const inv = await prisma.investment.count({
      where: { userId: session.id, status: { not: "CANCELLED" }, operation: { projectId } },
    });
    if (inv > 0) return session;
  }
  return null;
}

/**
 * Produtos do projeto com estoque e resumo de vendas por produto e por canal.
 * Investidores não recebem nome de comprador.
 */
export async function getProjectSalesOverview(projectId: string) {
  const session = await canViewProject(projectId);
  if (!session) return { error: "Não autorizado." };

  const [products, sales] = await Promise.all([
    prisma.projectProduct.findMany({ where: { projectId }, orderBy: { name: "asc" } }),
    prisma.cycleSale.findMany({
      where: { cycle: { operation: { projectId } } },
      orderBy: { saleDate: "desc" },
      select: {
        id: true,
        quantity: true,
        unitPrice: true,
        totalValue: true,
        saleDate: true,
        channel: true,
        buyerName: true,
        productId: true,
        registeredById: true,
        cycle: { select: { status: true, cycleNumber: true, operation: { select: { operationCode: true } } } },
      },
    }),
  ]);

  const byProduct = products.map((p) => {
    const ps = sales.filter((s) => s.productId === p.id);
    const sold = ps.reduce((n, s) => n + s.quantity, 0);
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      quantityImported: p.quantityImported,
      unitCost: p.unitCost,
      suggestedPrice: p.suggestedPrice,
      sold,
      stock: p.quantityImported - sold,
      revenue: ps.reduce((n, s) => n + s.totalValue, 0),
    };
  });
  const unassigned = sales.filter((s) => !s.productId);
  if (unassigned.length) {
    byProduct.push({
      id: "",
      name: "Sem produto informado",
      sku: null,
      quantityImported: 0,
      unitCost: null,
      suggestedPrice: null,
      sold: unassigned.reduce((n, s) => n + s.quantity, 0),
      stock: 0,
      revenue: unassigned.reduce((n, s) => n + s.totalValue, 0),
    });
  }

  const channels = new Map<string, { channel: string; label: string; quantity: number; revenue: number }>();
  for (const s of sales) {
    const key = s.channel || "";
    const row = channels.get(key) ?? { channel: key, label: channelLabel(s.channel), quantity: 0, revenue: 0 };
    row.quantity += s.quantity;
    row.revenue += s.totalValue;
    channels.set(key, row);
  }

  const productName = new Map(products.map((p) => [p.id, p.name]));
  const isInvestor = session.role === "INVESTOR";

  return {
    success: true,
    data: {
      products: byProduct,
      channels: [...channels.values()].sort((a, b) => b.revenue - a.revenue),
      totals: {
        imported: products.reduce((n, p) => n + p.quantityImported, 0),
        sold: sales.reduce((n, s) => n + s.quantity, 0),
        revenue: sales.reduce((n, s) => n + s.totalValue, 0),
      },
      sales: sales.slice(0, 100).map((s) => ({
        id: s.id,
        date: s.saleDate,
        product: s.productId ? productName.get(s.productId) ?? "—" : "—",
        channel: channelLabel(s.channel),
        quantity: s.quantity,
        unitPrice: s.unitPrice,
        total: s.totalValue,
        operationCode: s.cycle.operation.operationCode,
        cycleClosed: s.cycle.status === "COMPLETED",
        // Comprador: só para admin e tomador
        buyer: isInvestor ? null : s.buyerName,
        mine: s.registeredById === session.id,
      })),
    },
  };
}

const productSchema = z.object({
  projectId: z.string().min(1),
  id: z.string().optional(),
  name: z.string().trim().min(1, "Informe o nome do produto."),
  sku: z.string().trim().max(60).optional(),
  quantityImported: z.number().int().min(0),
  unitCost: z.number().min(0).optional(),
  suggestedPrice: z.number().min(0).optional(),
});

export const saveProjectProduct = adminAction
  .inputSchema(productSchema)
  .action(async ({ parsedInput: d, ctx: { session } }) => {
    const data = {
      name: d.name,
      sku: d.sku || null,
      quantityImported: d.quantityImported,
      unitCost: d.unitCost ?? null,
      suggestedPrice: d.suggestedPrice ?? null,
    };
    if (d.id) {
      const current = await prisma.projectProduct.findUnique({
        where: { id: d.id },
        include: { sales: { select: { quantity: true } } },
      });
      if (!current || current.projectId !== d.projectId) return { error: "Produto não encontrado." };
      const sold = current.sales.reduce((n, s) => n + s.quantity, 0);
      if (d.quantityImported < sold) return { error: `Já foram vendidas ${sold} unidades deste produto.` };
      await prisma.projectProduct.update({ where: { id: d.id }, data });
    } else {
      await prisma.projectProduct.create({ data: { ...data, projectId: d.projectId } });
    }
    await logAudit(session, "PROJECT_PRODUCT_SAVED", "FundingProject", d.projectId, { name: d.name });
    revalidatePath(`/admin/projetos/${d.projectId}`);
    return { success: true };
  });

export const deleteProjectProduct = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const p = await prisma.projectProduct.findUnique({ where: { id }, include: { _count: { select: { sales: true } } } });
    if (!p) return { error: "Produto não encontrado." };
    if (p._count.sales > 0) return { error: "Este produto já tem vendas registradas e não pode ser excluído." };
    await prisma.projectProduct.delete({ where: { id } });
    await logAudit(session, "PROJECT_PRODUCT_DELETED", "FundingProject", p.projectId, { name: p.name });
    revalidatePath(`/admin/projetos/${p.projectId}`);
    return { success: true };
  });
