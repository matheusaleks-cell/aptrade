"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { adminAction } from "./safe-action";
import { getSystemConfig } from "./actions";
import { revalidatePath } from "next/cache";
import { IMPORT_LOT_STATUS_ORDER as STATUS_ORDER, IMPORT_LOT_STATUS_LABELS as STATUS_LABELS, getImportLotProgress as getProgressPercentage } from "./import-lot-status";
import { notify } from "./notify";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";

// ==================== ADMIN - IMPORT LOT MANAGEMENT ====================

export const getImportLots = adminAction.action(async () => {
  const lots = await prisma.importLot.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      supplier: { select: { id: true, name: true, country: true } },
      operation: {
        select: { id: true, operationCode: true, project: { select: { name: true } } },
      },
      _count: { select: { documents: true } },
    },
  });

  return {
    success: true,
    data: lots.map((lot) => ({
      id: lot.id,
      batchCode: lot.batchCode,
      operationId: lot.operationId,
      operationCode: lot.operation.operationCode,
      projectName: lot.operation.project.name,
      supplierId: lot.supplierId,
      supplier: lot.supplier,
      countryOrigin: lot.countryOrigin,
      purchaseDate: lot.purchaseDate,
      expectedShipmentDate: lot.expectedShipmentDate,
      expectedArrivalDate: lot.expectedArrivalDate,
      currency: lot.currency,
      exchangeRate: lot.exchangeRate,
      contractedRate: lot.contractedRate,
      fobValue: lot.fobValue,
      freight: lot.freight,
      insurance: lot.insurance,
      customsTaxes: lot.customsTaxes,
      customsFees: lot.customsFees,
      totalCostNationalized: lot.totalCostNationalized,
      quantityItems: lot.quantityItems,
      status: lot.status,
      expectedMarginPct: lot.expectedMarginPct,
      realizedMarginPct: lot.realizedMarginPct,
      notes: lot.notes,
      createdAt: lot.createdAt,
      documentCount: lot._count.documents,
      progress: getProgressPercentage(lot.status),
    })),
  };
});

const createImportLotSchema = z.object({
  operationId: z.string().min(1, "Operação é obrigatória."),
  supplierId: z.string().optional().nullable(),
  countryOrigin: z.string().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  expectedShipmentDate: z.string().optional().nullable(),
  expectedArrivalDate: z.string().optional().nullable(),
  currency: z.string().optional(),
  exchangeRate: z.coerce.number().optional(),
  fobValue: z.coerce.number().optional(),
  freight: z.coerce.number().optional(),
  insurance: z.coerce.number().optional(),
  quantityItems: z.coerce.number().int().optional(),
  expectedMarginPct: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const createImportLot = adminAction
  .inputSchema(createImportLotSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    const year = new Date().getFullYear();
    const random4 = Math.floor(1000 + Math.random() * 9000).toString();
    const batchCode = `LOT-${year}-${random4}`;

    const fobValue = data.fobValue || 0;
    const freight = data.freight || 0;
    const insurance = data.insurance || 0;
    const exchangeRate = data.exchangeRate || 5.0;
    const quantityItems = data.quantityItems || 0;

    // Calcula os impostos de referencia usando as aliquotas configuradas em Configuracoes
    const config = await getSystemConfig();
    const valorAduaneiro = (fobValue + freight + insurance) * exchangeRate;
    const customsTaxes = valorAduaneiro * config.iiRate;
    const customsFees = valorAduaneiro * (config.pisRate + config.cofinsRate);
    const icmsFactor = 1 - config.icmsRate;
    const totalCostNationalized =
      (valorAduaneiro + customsTaxes + customsFees + config.siscomexFixed) / icmsFactor;

    try {
      const lot = await prisma.importLot.create({
        data: {
          batchCode,
          operationId: data.operationId,
          supplierId: data.supplierId || null,
          countryOrigin: data.countryOrigin || null,
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
          expectedShipmentDate: data.expectedShipmentDate
            ? new Date(data.expectedShipmentDate)
            : null,
          expectedArrivalDate: data.expectedArrivalDate
            ? new Date(data.expectedArrivalDate)
            : null,
          currency: data.currency || "USD",
          exchangeRate,
          fobValue,
          freight,
          insurance,
          customsTaxes,
          customsFees,
          totalCostNationalized,
          quantityItems,
          status: "PEDIDO_FEITO",
          expectedMarginPct: data.expectedMarginPct ?? null,
          notes: data.notes || null,
        },
      });

      await logAudit(session, AUDIT.IMPORT_LOT_CREATED, "ImportLot", lot.id, { batchCode });

      revalidatePath("/admin/lotes");
      return { success: true, data: { id: lot.id, batchCode } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Codigo de lote duplicado. Tente novamente." };
      }
      return { error: "Erro ao criar lote de importacao." };
    }
  });

export const updateLotStatus = adminAction
  .inputSchema(z.object({ id: z.string().min(1), newStatus: z.string().min(1) }))
  .action(async ({ parsedInput: { id, newStatus }, ctx: { session } }) => {
    const lot = await prisma.importLot.findUnique({
      where: { id },
      select: {
        status: true,
        batchCode: true,
        operationId: true,
        operation: { select: { projectId: true, project: { select: { ownerId: true } } } },
      },
    });

    if (!lot) return { error: "Lote nao encontrado." };

    const currentIndex = STATUS_ORDER.indexOf(
      lot.status as (typeof STATUS_ORDER)[number]
    );
    const newIndex = STATUS_ORDER.indexOf(
      newStatus as (typeof STATUS_ORDER)[number]
    );

    if (newIndex < 0) {
      return { error: "Status invalido." };
    }

    if (newIndex !== currentIndex + 1) {
      return {
        error: `Transicao invalida de ${lot.status} para ${newStatus}. O proximo status valido e ${STATUS_ORDER[currentIndex + 1] ?? "nenhum"}.`,
      };
    }

    await prisma.importLot.update({
      where: { id },
      data: { status: newStatus },
    });

    await logAudit(session, AUDIT.IMPORT_LOT_STATUS_CHANGED, "ImportLot", id, { from: lot.status, to: newStatus });

    // Avisa investidores da operacao (que optaram por notificacoes de andamento) e o
    // tomador do projeto — via notify() para que tambem disparem e-mail/push, nao so
    // a notificacao in-app.
    const investorIds = await prisma.investment.findMany({
      where: { operationId: lot.operationId, status: { in: ["CONFIRMED", "SETTLED"] } },
      select: { userId: true },
      distinct: ["userId"],
    });
    const statusMessage = `O lote ${lot.batchCode} avançou para: ${STATUS_LABELS[newStatus] || newStatus}.`;
    const recipientIds = new Set<string>(investorIds.map((i) => i.userId));
    if (lot.operation.project.ownerId) recipientIds.add(lot.operation.project.ownerId);
    for (const userId of recipientIds) {
      await notify(userId, "Atualização de andamento da carga", statusMessage, "LOGISTICA", "notifyTransactions");
    }

    if (lot.operation.projectId) {
      await prisma.projectTimelineEvent.create({
        data: {
          projectId: lot.operation.projectId,
          type: "LOT_STATUS_CHANGED",
          title: `Lote ${lot.batchCode}: ${STATUS_LABELS[newStatus] || newStatus}`,
          message: statusMessage,
        },
      });
    }

    revalidatePath("/admin/lotes");
    revalidatePath(`/admin/projetos/${lot.operation.projectId}`);
    return { success: true };
  });

export const updateLotContractedRate = adminAction
  .inputSchema(z.object({ id: z.string().min(1), contractedRate: z.coerce.number().positive("Câmbio contratado deve ser positivo.") }))
  .action(async ({ parsedInput: { id, contractedRate }, ctx: { session } }) => {
    const lot = await prisma.importLot.findUnique({ where: { id }, select: { batchCode: true, operationId: true } });
    if (!lot) return { error: "Lote nao encontrado." };

    await prisma.importLot.update({ where: { id }, data: { contractedRate } });

    await logAudit(session, AUDIT.IMPORT_LOT_CONTRACTED_RATE_SET, "ImportLot", id, { contractedRate });

    revalidatePath("/admin/importacao/lotes");
    revalidatePath("/admin/relatorios");
    return { success: true };
  });

export const deleteImportLot = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const docCount = await prisma.document.count({
      where: { lotId: id },
    });

    if (docCount > 0) {
      return {
        error: `Nao e possivel excluir. Lote possui ${docCount} documento(s) vinculado(s).`,
      };
    }

    await prisma.importLot.delete({ where: { id } });

    await logAudit(session, AUDIT.IMPORT_LOT_DELETED, "ImportLot", id);

    revalidatePath("/admin/lotes");
    return { success: true };
  });

export const addLotDocument = adminAction
  .inputSchema(
    z.object({
      lotId: z.string().min(1),
      name: z.string().min(1),
      type: z.string().min(1),
      category: z.string().min(1),
      size: z.string(),
      base64Data: z.string().min(1),
    })
  )
  .action(async ({ parsedInput: data }) => {
    const doc = await prisma.document.create({
      data: {
        name: data.name,
        type: data.type,
        category: data.category,
        size: data.size,
        base64Data: data.base64Data,
        lotId: data.lotId,
      },
    });

    revalidatePath("/admin/lotes");
    return { success: true, data: { id: doc.id } };
  });

export const deleteLotDocument = adminAction
  .inputSchema(z.object({ documentId: z.string().min(1) }))
  .action(async ({ parsedInput: { documentId } }) => {
    await prisma.document.delete({ where: { id: documentId } });

    revalidatePath("/admin/lotes");
    return { success: true };
  });
