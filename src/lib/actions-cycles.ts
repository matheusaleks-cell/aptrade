"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { getSystemConfig } from "./actions";
import { logAudit } from "./audit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "./safe-action";

// ==================== ADMIN - CICLOS DE VENDA / DISTRIBUICAO ====================
// Fecha o laco entre o lote fisico de importacao e o retorno pago a
// investidores/tomadores: cada venda registrada contra um lote alimenta o
// ciclo aberto da operacao, que acumula receita, custo e o split de lucro.

async function recomputeLotMargin(lotId: string) {
  const lot = await prisma.importLot.findUnique({
    where: { id: lotId },
    select: { totalCostNationalized: true, quantityItems: true },
  });
  if (!lot || lot.quantityItems <= 0) return;

  const sales = await prisma.cycleSale.findMany({
    where: { lotId },
    select: { quantity: true, totalValue: true },
  });

  const unitCost = lot.totalCostNationalized / lot.quantityItems;
  const soldQty = sales.reduce((s, r) => s + r.quantity, 0);
  const soldValue = sales.reduce((s, r) => s + r.totalValue, 0);
  const soldCost = unitCost * soldQty;

  const realizedMarginPct = soldValue > 0 ? ((soldValue - soldCost) / soldValue) * 100 : null;

  await prisma.importLot.update({
    where: { id: lotId },
    data: { realizedMarginPct },
  });
}

async function recomputeCycle(cycleId: string) {
  const cycle = await prisma.operationCycle.findUnique({
    where: { id: cycleId },
    include: {
      sales: { include: { lot: { select: { totalCostNationalized: true, quantityItems: true } } } },
      operation: { include: { project: { select: { profitSplitPct: true } } } },
    },
  });
  if (!cycle) return;

  const config = await getSystemConfig();

  let quantity = 0;
  let grossRevenue = 0;
  let totalCost = 0;

  for (const sale of cycle.sales) {
    quantity += sale.quantity;
    grossRevenue += sale.totalValue;
    const unitCost =
      sale.lot && sale.lot.quantityItems > 0
        ? sale.lot.totalCostNationalized / sale.lot.quantityItems
        : 0;
    totalCost += unitCost * sale.quantity;
  }

  const salesTax = grossRevenue * config.salesTaxRate;
  const opExpenses = grossRevenue * config.opExRate;
  const netProfit = grossRevenue - salesTax - opExpenses - totalCost;

  const splitPct = cycle.operation.project.profitSplitPct;
  const investorShare = netProfit > 0 ? netProfit * splitPct : 0;
  const companyShare = netProfit > 0 ? netProfit - investorShare : 0;

  await prisma.operationCycle.update({
    where: { id: cycleId },
    data: { quantity, grossRevenue, totalCost, investorShare, companyShare },
  });
}

function revalidateCycleRoutes(operationId: string) {
  revalidatePath("/admin/operacoes");
  revalidatePath("/admin/importacao/lotes");
  revalidatePath("/admin/financeiro");
  revalidatePath("/admin/relatorios");
  revalidatePath(`/dono-projeto/projetos/${operationId}`);
  revalidatePath("/dono-projeto");
  revalidatePath("/investidor");
}

export async function getOperationCycles(operationId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    include: {
      project: { select: { name: true, profitSplitPct: true } },
      importLots: {
        select: {
          id: true,
          batchCode: true,
          status: true,
          quantityItems: true,
          totalCostNationalized: true,
          realizedMarginPct: true,
          cycleSales: { select: { quantity: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      cycles: {
        orderBy: { cycleNumber: "asc" },
        include: {
          sales: {
            orderBy: { saleDate: "desc" },
            include: {
              lot: { select: { batchCode: true } },
              customer: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!operation) return { error: "Operacao nao encontrada." };

  const lots = operation.importLots.map((lot) => {
    const soldQty = lot.cycleSales.reduce((s, r) => s + r.quantity, 0);
    return {
      id: lot.id,
      batchCode: lot.batchCode,
      status: lot.status,
      quantityItems: lot.quantityItems,
      remainingQty: Math.max(0, lot.quantityItems - soldQty),
      realizedMarginPct: lot.realizedMarginPct,
    };
  });

  return {
    success: true,
    data: {
      projectName: operation.project.name,
      profitSplitPct: operation.project.profitSplitPct,
      lots,
      cycles: operation.cycles.map((c) => ({
        id: c.id,
        cycleNumber: c.cycleNumber,
        quantity: c.quantity,
        grossRevenue: c.grossRevenue,
        totalCost: c.totalCost,
        investorShare: c.investorShare,
        companyShare: c.companyShare,
        status: c.status,
        sales: c.sales.map((s) => ({
          id: s.id,
          buyerName: s.buyerName,
          quantity: s.quantity,
          unitPrice: s.unitPrice,
          totalValue: s.totalValue,
          saleDate: s.saleDate,
          lotCode: s.lot?.batchCode ?? null,
          customerName: s.customer?.name ?? null,
        })),
      })),
    },
  };
}

export const registerCycleSale = adminAction
  .inputSchema(
    z.object({
      operationId: z.string().min(1),
      lotId: z.string().min(1),
      buyerName: z.string().min(1, "Comprador é obrigatório"),
      customerId: z.string().optional(),
      quantity: z.number().positive("Quantidade deve ser positiva"),
      unitPrice: z.number().positive("Preço unitário deve ser positivo"),
      saleDate: z.string().min(1),
    })
  )
  .action(async ({ parsedInput: data }) => {
    const lot = await prisma.importLot.findUnique({
      where: { id: data.lotId },
      include: { cycleSales: { select: { quantity: true } } },
    });
    if (!lot || lot.operationId !== data.operationId) {
      return { error: "Lote nao encontrado nesta operacao." };
    }

    const soldQty = lot.cycleSales.reduce((s, r) => s + r.quantity, 0);
    const remainingQty = lot.quantityItems - soldQty;
    if (data.quantity > remainingQty) {
      return { error: `Quantidade excede o saldo disponivel do lote (${remainingQty} un.).` };
    }

    let cycle = await prisma.operationCycle.findFirst({
      where: { operationId: data.operationId, status: "PENDING" },
      orderBy: { cycleNumber: "desc" },
    });

    if (!cycle) {
      const lastCycle = await prisma.operationCycle.findFirst({
        where: { operationId: data.operationId },
        orderBy: { cycleNumber: "desc" },
      });
      cycle = await prisma.operationCycle.create({
        data: {
          operationId: data.operationId,
          cycleNumber: (lastCycle?.cycleNumber ?? 0) + 1,
          status: "PENDING",
        },
      });
    }

    await prisma.cycleSale.create({
      data: {
        cycleId: cycle.id,
        lotId: data.lotId,
        customerId: data.customerId || null,
        buyerName: data.buyerName,
        quantity: data.quantity,
        unitPrice: data.unitPrice,
        totalValue: data.quantity * data.unitPrice,
        saleDate: new Date(data.saleDate),
      },
    });

    await recomputeCycle(cycle.id);
    await recomputeLotMargin(data.lotId);

    revalidateCycleRoutes(data.operationId);
    return { success: true, data: { cycleId: cycle.id } };
  });

export const deleteCycleSale = adminAction
  .inputSchema(z.object({ saleId: z.string().min(1) }))
  .action(async ({ parsedInput: { saleId } }) => {
    const sale = await prisma.cycleSale.findUnique({
      where: { id: saleId },
      include: { cycle: true },
    });
    if (!sale) return { error: "Venda nao encontrada." };
    if (sale.cycle.status !== "PENDING") {
      return { error: "Nao e possivel remover venda de um ciclo ja fechado." };
    }

    const lotId = sale.lotId;
    const cycleId = sale.cycleId;
    await prisma.cycleSale.delete({ where: { id: saleId } });

    const remaining = await prisma.cycleSale.count({ where: { cycleId } });
    if (remaining === 0) {
      await prisma.operationCycle.delete({ where: { id: cycleId } });
    } else {
      await recomputeCycle(cycleId);
    }
    if (lotId) await recomputeLotMargin(lotId);

    revalidateCycleRoutes(sale.cycle.operationId);
    return { success: true };
  });

export const closeCycle = adminAction
  .inputSchema(z.object({ cycleId: z.string().min(1) }))
  .action(async ({ parsedInput: { cycleId }, ctx: { session } }) => {
    const cycle = await prisma.operationCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) return { error: "Ciclo nao encontrado." };
    if (cycle.status !== "PENDING") return { error: "Ciclo ja esta fechado." };
    if (cycle.quantity <= 0) return { error: "Registre ao menos uma venda antes de fechar o ciclo." };

    const config = await prisma.systemConfig.findFirst({ orderBy: { createdAt: "desc" } });
    const appliedSalesTaxRate = config?.salesTaxRate ?? 0;
    const appliedOpExRate = config?.opExRate ?? 0;

    await prisma.operationCycle.update({
      where: { id: cycleId },
      data: {
        status: "COMPLETED",
        appliedSalesTaxRate,
        appliedOpExRate,
      },
    });


    await logAudit(session, "CYCLE_CLOSED", "OperationCycle", cycleId, {
      grossRevenue: cycle.grossRevenue,
      investorShare: cycle.investorShare,
      companyShare: cycle.companyShare,
    });

    revalidateCycleRoutes(cycle.operationId);
    return { success: true };
  });
