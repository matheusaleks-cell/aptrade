"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import { adminAction } from "./safe-action";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { createWithUniqueCode } from "./unique-code";

// Criação do projeto pelo "Novo projeto" em fases: projeto + primeira operação de
// captação numa única transação, já com tomador, NCM, estrutura e risco definidos.

const createProjectFullSchema = z
  .object({
    // Fase 1 — Produto
    name: z.string().trim().min(2, "Informe o nome do produto/projeto."),
    description: z.string().trim().max(5000).optional(),
    productCategory: z.string().trim().max(120).optional(),
    ncm: z.string().trim().regex(/^\d{4}\.\d{2}\.\d{2}$/, "NCM deve ter 8 dígitos no formato 0000.00.00."),
    originCountry: z.string().trim().max(80).optional(),
    // Fase 2 — Tomador
    ownerId: z.string().optional(),
    // Investidor já definido na montagem do projeto (aporte fica pendente de confirmação)
    investorId: z.string().optional(),
    investorAmount: z.number().min(0).optional(),
    // Fase 3 — Captação e estrutura
    totalAmount: z.number().positive("Informe a meta de captação."),
    minInvestment: z.number().positive("Informe o aporte mínimo."),
    expectedMonths: z.number().int().min(1, "Prazo mínimo de 1 mês.").max(120),
    modality: z.enum(["PROFIT_SHARE", "FIXED"]),
    profitSplitPct: z.number().min(0).max(1),
    aptradeSharePct: z.number().min(0).max(1),
    fixedRateMonthly: z.number().min(0).max(1).optional(),
    payoutRule: z.enum(["AT_SETTLEMENT", "REINVEST"]),
    maxCycles: z.number().int().min(1).max(50),
    // Fase 4 — Risco
    riskLevel: z.enum(["BAIXO", "MEDIO", "ALTO"]),
    ownerRating: z.enum(["A", "B", "C", "D", "E"]),
    riskNotes: z.string().trim().max(5000).optional(),
  })
  .refine((d) => d.minInvestment <= d.totalAmount, {
    message: "O aporte mínimo não pode ser maior que a meta de captação.",
    path: ["minInvestment"],
  })
  .refine((d) => d.modality !== "FIXED" || (d.fixedRateMonthly ?? 0) > 0, {
    message: "Informe a taxa mensal para a modalidade de taxa fixa.",
    path: ["fixedRateMonthly"],
  });

export const createProjectFull = adminAction
  .inputSchema(createProjectFullSchema)
  .action(async ({ parsedInput: d, ctx: { session } }) => {
    if (d.ownerId) {
      const owner = await prisma.user.findUnique({ where: { id: d.ownerId }, select: { role: true } });
      if (!owner || owner.role !== "PROJECT_OWNER") return { error: "Tomador inválido." };
    }
    if (d.investorId) {
      const inv = await prisma.user.findUnique({ where: { id: d.investorId }, select: { role: true } });
      if (!inv || inv.role !== "INVESTOR") return { error: "Investidor inválido." };
      if (!d.investorAmount || d.investorAmount <= 0) return { error: "Informe o valor do aporte do investidor." };
      if (d.investorAmount > d.totalAmount) return { error: "O aporte do investidor não pode passar da meta de captação." };
    }

    const year = new Date().getFullYear();
    const result = await createWithUniqueCode(
      () => `OP-${year}-${Math.floor(1000 + Math.random() * 9000)}`,
      (operationCode) =>
        prisma.$transaction(async (tx) => {
          const project = await tx.fundingProject.create({
            data: {
              name: d.name,
              description: d.description || null,
              // Categoria do Radar de Mercado; sem categoria, fica "Importacao"
              productCategory: d.productCategory || "Importacao",
              ncm: d.ncm,
              originCountry: d.originCountry || null,
              ownerId: d.ownerId || null,
              maxCycles: d.maxCycles,
              profitSplitPct: d.profitSplitPct,
              aptradeSharePct: d.aptradeSharePct,
              payoutRule: d.payoutRule,
              riskLevel: d.riskLevel,
              ownerRating: d.ownerRating,
              riskNotes: d.riskNotes || null,
              status: "ACTIVE",
            },
          });
          const operation = await tx.fundingOperation.create({
            data: {
              operationCode,
              projectId: project.id,
              totalAmount: d.totalAmount,
              minInvestment: d.minInvestment,
              modality: d.modality,
              fixedRateMonthly: d.modality === "FIXED" ? d.fixedRateMonthly ?? null : null,
              expectedMonths: d.expectedMonths,
              // Rascunho: a captação é aberta em Operações quando tudo estiver pronto
              status: "DRAFT",
            },
          });
          if (d.investorId && d.investorAmount) {
            await tx.investment.create({
              data: { userId: d.investorId, operationId: operation.id, amount: d.investorAmount, status: "PENDING" },
            });
          }
          return { projectId: project.id, operationCode: operation.operationCode };
        })
    );

    await logAudit(session, AUDIT.PROJECT_CREATED, "FundingProject", result.projectId, {
      name: d.name,
      ncm: d.ncm,
      operationCode: result.operationCode,
    });

    revalidatePath("/admin/projetos");
    revalidatePath("/admin/operacoes");
    revalidatePath("/admin");
    return { success: true, data: result };
  });

// Ajuste da divisão do lucro de um projeto existente (vale para os próximos recálculos de ciclo)
export const updateProjectSplit = adminAction
  .inputSchema(
    z.object({
      projectId: z.string().min(1),
      profitSplitPct: z.number().min(0).max(1),
      aptradeSharePct: z.number().min(0).max(1),
    })
  )
  .action(async ({ parsedInput: d, ctx: { session } }) => {
    await prisma.fundingProject.update({
      where: { id: d.projectId },
      data: { profitSplitPct: d.profitSplitPct, aptradeSharePct: d.aptradeSharePct },
    });
    await logAudit(session, "PROJECT_SPLIT_UPDATED", "FundingProject", d.projectId, {
      profitSplitPct: d.profitSplitPct,
      aptradeSharePct: d.aptradeSharePct,
    });
    revalidatePath(`/admin/projetos/${d.projectId}`);
    return { success: true };
  });
