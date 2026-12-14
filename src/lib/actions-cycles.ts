"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { getSystemConfig } from "./actions";
import { logAudit } from "./audit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "./safe-action";
import { getIrRate } from "./calculations";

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
      sales: {
        include: {
          lot: { select: { totalCostNationalized: true, quantityItems: true } },
          product: { select: { unitCost: true } },
        },
      },
      operation: { include: { project: { select: { profitSplitPct: true, aptradeSharePct: true } } } },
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
    // Custo unitário: do lote (custo nacionalizado ÷ itens) ou, sem lote, o custo cadastrado no produto
    const unitCost =
      sale.lot && sale.lot.quantityItems > 0
        ? sale.lot.totalCostNationalized / sale.lot.quantityItems
        : sale.product?.unitCost ?? 0;
    totalCost += unitCost * sale.quantity;
  }

  const salesTax = grossRevenue * config.salesTaxRate;
  const opExpenses = grossRevenue * config.opExRate;
  const netProfit = grossRevenue - salesTax - opExpenses - totalCost;

  // Divisão em três partes: primeiro a Aptrade tira o % dela do lucro líquido;
  // o restante é dividido entre investidor (split do projeto) e tomador (companyShare).
  const splitPct = cycle.operation.project.profitSplitPct;
  const aptradePct = cycle.operation.project.aptradeSharePct ?? 0;
  const aptradeShare = netProfit > 0 ? netProfit * aptradePct : 0;
  const distributable = netProfit > 0 ? netProfit - aptradeShare : 0;
  const investorShare = distributable * splitPct;
  const companyShare = distributable - investorShare;

  await prisma.operationCycle.update({
    where: { id: cycleId },
    data: { quantity, grossRevenue, totalCost, investorShare, companyShare, aptradeShare },
  });
}

// Distribui o investorShare de um ciclo fechado entre os investimentos
// confirmados da operacao, proporcional ao valor aportado por cada um.
// Os campos gross/ir/netReturn do Investment sao acumulados (um investimento
// pode receber parcelas de varios ciclos ao longo do tempo), com a aliquota
// de IR recalculada sobre o total acumulado a cada fechamento.
//
// Preferencias de automacao do investidor (InvestmentSettings) sao aplicadas
// aqui, no unico ponto em que dinheiro efetivamente muda de mao entre ciclos:
// - autoReinvest: o rendimento liquido deste ciclo (netDelta) vira um novo
//   Investment CONFIRMED na mesma operacao, em vez de saldo disponivel para
//   saque. grossReturn/irAmount continuam acumulando normalmente (o IR e
//   devido independente de reinvestimento, mantendo o Informe de IRPF correto).
// - autoRedeem: se nao for reinvestido, o netDelta gera automaticamente uma
//   WithdrawalRequest PENDING (ainda passa pela aprovacao normal do admin —
//   nao ha transferencia PIX automatica na plataforma).
async function distributeCycleReturn(cycleId: string) {
  const cycle = await prisma.operationCycle.findUnique({ where: { id: cycleId } });
  if (!cycle || cycle.investorShare <= 0) return;

  const investments = await prisma.investment.findMany({
    where: { operationId: cycle.operationId, status: "CONFIRMED" },
    select: {
      id: true,
      userId: true,
      amount: true,
      grossReturn: true,
      netReturn: true,
      createdAt: true,
      autoReinvest: true,
      notifyTransit: true,
      autoRedeem: true,
      user: { select: { pixKey: true } },
    },
  });

  const totalInvested = investments.reduce((s, i) => s + i.amount, 0);
  if (totalInvested <= 0) return;

  const now = new Date();

  for (const inv of investments) {
    const portion = cycle.investorShare * (inv.amount / totalInvested);
    const grossReturn = (inv.grossReturn ?? 0) + portion;
    const days = Math.floor((now.getTime() - new Date(inv.createdAt).getTime()) / 86400000);
    const irAmount = grossReturn * getIrRate(days);
    const netReturn = grossReturn - irAmount;
    const netDelta = netReturn - (inv.netReturn ?? 0);

    if (inv.autoReinvest && netDelta > 0) {
      await prisma.$transaction([
        prisma.investment.update({
          where: { id: inv.id },
          data: { grossReturn, irAmount, netReturn: inv.netReturn ?? 0 },
        }),
        prisma.investment.create({
          data: {
            userId: inv.userId,
            operationId: cycle.operationId,
            amount: netDelta,
            status: "CONFIRMED",
            autoReinvest: inv.autoReinvest,
            notifyTransit: inv.notifyTransit,
            autoRedeem: inv.autoRedeem,
          },
        }),
      ]);
      continue;
    }

    await prisma.investment.update({
      where: { id: inv.id },
      data: { grossReturn, irAmount, netReturn },
    });

    if (inv.autoRedeem && netDelta > 0 && inv.user.pixKey) {
      await prisma.withdrawalRequest.create({
        data: {
          userId: inv.userId,
          amount: netDelta,
          pixKey: inv.user.pixKey,
          status: "PENDING",
          notes: "Solicitação automática (Resgate Automático ativado)",
        },
      });
    }
  }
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
        aptradeShare: c.aptradeShare,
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

    await distributeCycleReturn(cycleId);

    await logAudit(session, "CYCLE_CLOSED", "OperationCycle", cycleId, {
      grossRevenue: cycle.grossRevenue,
      investorShare: cycle.investorShare,
      companyShare: cycle.companyShare,
    });

    revalidateCycleRoutes(cycle.operationId);
    return { success: true };
  });

// ==================== TOMADOR - REGISTRO DE VENDAS ====================
// O tomador (dono da loja) lança as vendas que faz; elas entram no ciclo aberto da
// operação e recalculam a divisão entre investidor, tomador e Aptrade.

const OWNER_SALE_CHANNELS = ["LOJA_FISICA", "MARKETPLACE", "SITE_REDES", "ATACADO"] as const;

const ownerSaleSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1, "Escolha o produto."),
  quantity: z.number().int().positive("Quantidade deve ser maior que zero."),
  unitPrice: z.number().positive("Informe o preço unitário."),
  channel: z.enum(OWNER_SALE_CHANNELS),
  saleDate: z.string().min(1),
  buyerName: z.string().trim().max(120).optional(),
});

export async function ownerRegisterSale(input: z.infer<typeof ownerSaleSchema>) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Não autorizado." };
  const parsed = ownerSaleSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;

  const project = await prisma.fundingProject.findUnique({
    where: { id: d.projectId },
    select: { ownerId: true, name: true },
  });
  if (!project || project.ownerId !== session.id) return { error: "Projeto não encontrado." };

  const product = await prisma.projectProduct.findUnique({
    where: { id: d.productId },
    include: { sales: { select: { quantity: true } } },
  });
  if (!product || product.projectId !== d.projectId) return { error: "Produto não encontrado neste projeto." };
  const stock = product.quantityImported - product.sales.reduce((n, s) => n + s.quantity, 0);
  if (d.quantity > stock) return { error: `Estoque insuficiente: restam ${stock} unidade(s) de ${product.name}.` };

  const saleDate = new Date(`${d.saleDate}T12:00:00`);
  if (isNaN(saleDate.getTime()) || saleDate.getTime() > Date.now() + 86_400_000) {
    return { error: "Data da venda inválida." };
  }

  // Operação em vendas do projeto (a mais recente que já não está em captação/encerrada)
  const operation = await prisma.fundingOperation.findFirst({
    where: { projectId: d.projectId, status: { in: ["IN_PROGRESS", "SOLD"] } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!operation) {
    return { error: "As vendas são liberadas quando a mercadoria da operação estiver disponível (fase de importação/vendas)." };
  }

  let cycle = await prisma.operationCycle.findFirst({
    where: { operationId: operation.id, status: "PENDING" },
    orderBy: { cycleNumber: "desc" },
  });
  if (!cycle) {
    const last = await prisma.operationCycle.findFirst({ where: { operationId: operation.id }, orderBy: { cycleNumber: "desc" } });
    cycle = await prisma.operationCycle.create({
      data: { operationId: operation.id, cycleNumber: (last?.cycleNumber ?? 0) + 1, status: "PENDING" },
    });
  }

  const sale = await prisma.cycleSale.create({
    data: {
      cycleId: cycle.id,
      productId: product.id,
      channel: d.channel,
      registeredById: session.id,
      buyerName: d.buyerName || "Venda direta",
      quantity: d.quantity,
      unitPrice: d.unitPrice,
      totalValue: d.quantity * d.unitPrice,
      saleDate,
    },
  });

  await recomputeCycle(cycle.id);
  await logAudit(session, "OWNER_SALE_REGISTERED", "CycleSale", sale.id, {
    projectId: d.projectId,
    product: product.name,
    quantity: d.quantity,
    channel: d.channel,
  });
  revalidateCycleRoutes(operation.id);
  revalidatePath(`/admin/projetos/${d.projectId}`);
  return { success: true };
}

/** O tomador pode desfazer uma venda que ele mesmo lançou, enquanto o ciclo não foi fechado. */
export async function ownerDeleteSale(saleId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Não autorizado." };
  const sale = await prisma.cycleSale.findUnique({
    where: { id: saleId },
    include: { cycle: { select: { id: true, status: true, operationId: true, operation: { select: { project: { select: { id: true, ownerId: true } } } } } } },
  });
  if (!sale || sale.cycle.operation.project.ownerId !== session.id || sale.registeredById !== session.id) {
    return { error: "Venda não encontrada." };
  }
  if (sale.cycle.status === "COMPLETED") return { error: "O ciclo desta venda já foi fechado; peça o ajuste à Aptrade." };

  await prisma.cycleSale.delete({ where: { id: saleId } });
  await recomputeCycle(sale.cycle.id);
  await logAudit(session, "OWNER_SALE_DELETED", "CycleSale", saleId, { projectId: sale.cycle.operation.project.id });
  revalidateCycleRoutes(sale.cycle.operationId);
  return { success: true };
}
