"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import { getSession } from "./auth";
import { adminAction } from "./safe-action";
import { logAudit } from "./audit";
import { uploadBuffer, downloadBuffer, deleteObject } from "./storage";
import { notify } from "./notify";
import { getSystemConfig } from "./actions";
import { CONTRACT_VARIABLES, DEFAULT_CONTRACT_TEMPLATE, fillContractTemplate, formatAddress, formatCpfCnpj } from "./contract-template";
import { PROJECT_DOC_CATEGORIES } from "./project-documents";
import { generateContratoModeloPdfBuffer } from "./pdf/generator";
import { formatBRL } from "./calculations";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

// ==================== MODELO DE CONTRATO (Configurações → Contrato) ====================

export async function getContractTemplate() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };
  const config = await prisma.systemConfig.findFirst({ orderBy: { createdAt: "desc" }, select: { contractTemplate: true } });
  return {
    success: true,
    data: {
      template: config?.contractTemplate || DEFAULT_CONTRACT_TEMPLATE,
      isDefault: !config?.contractTemplate,
      variables: CONTRACT_VARIABLES,
    },
  };
}

export const saveContractTemplate = adminAction
  .inputSchema(z.object({ template: z.string().max(100_000) }))
  .action(async ({ parsedInput: { template }, ctx: { session } }) => {
    // Texto vazio = volta para o modelo padrão
    const value = template.trim() ? template : null;
    const config = await prisma.systemConfig.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true } });
    if (config) {
      await prisma.systemConfig.update({ where: { id: config.id }, data: { contractTemplate: value } });
    } else {
      await prisma.systemConfig.create({ data: { contractTemplate: value } });
    }
    await logAudit(session, "CONTRACT_TEMPLATE_UPDATED", "SystemConfig", config?.id ?? "novo", { length: template.length });
    revalidatePath("/admin/configuracoes");
    return { success: true };
  });

// ==================== DOCUMENTAÇÃO DO PROJETO ====================

export async function listProjectDocuments(projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const project = await prisma.fundingProject.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      operations: {
        select: {
          id: true,
          operationCode: true,
          investments: {
            where: { status: { not: "CANCELLED" } },
            select: { id: true, amount: true, contractUrl: true, user: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!project) return { error: "Projeto não encontrado." };

  const operationIds = project.operations.map((o) => o.id);
  const documents = await prisma.document.findMany({
    where: {
      OR: [{ projectId }, { operationId: { in: operationIds }, category: { in: PROJECT_DOC_CATEGORIES } }],
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, category: true, size: true, mimeType: true, createdAt: true, operationId: true, userId: true },
  });

  const investments = project.operations.flatMap((o) =>
    o.investments.map((inv) => ({
      id: inv.id,
      label: `${inv.user.name} — ${o.operationCode} — ${formatBRL(inv.amount)}`,
      hasContract: !!inv.contractUrl,
    }))
  );

  return { success: true, data: { documents, investments } };
}

export async function uploadProjectDocument(input: {
  projectId: string;
  category: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };
  if (!PROJECT_DOC_CATEGORIES.includes(input.category)) return { error: "Tipo de documento inválido." };

  const project = await prisma.fundingProject.findUnique({ where: { id: input.projectId }, select: { id: true, name: true } });
  if (!project) return { error: "Projeto não encontrado." };

  const buffer = Buffer.from(input.base64Data.split(",").pop() || "", "base64");
  if (buffer.length === 0) return { error: "Arquivo vazio." };
  if (buffer.length > MAX_FILE_BYTES) return { error: "Arquivo maior que 15 MB." };

  const safeName = input.fileName.replace(/[^\w.\-() ]+/g, "_").slice(0, 120) || "documento";
  const storageKey = `projects/${project.id}/${Date.now()}-${safeName}`;
  const mimeType = input.mimeType || "application/octet-stream";
  await uploadBuffer(storageKey, buffer, mimeType);

  const ext = safeName.includes(".") ? safeName.split(".").pop()!.toUpperCase() : "ARQUIVO";
  const doc = await prisma.document.create({
    data: {
      name: input.fileName.slice(0, 200),
      type: ext,
      category: input.category,
      size: `${(buffer.length / 1024 / 1024).toFixed(2)} MB`,
      storageKey,
      mimeType,
      projectId: project.id,
    },
  });

  await logAudit(session, "PROJECT_DOCUMENT_UPLOADED", "Document", doc.id, { projectId: project.id, category: input.category });
  revalidatePath(`/admin/projetos/${project.id}`);
  return { success: true, data: { id: doc.id } };
}

/** Devolve o arquivo (base64) para abrir/baixar no navegador. Só admin. */
export async function getProjectDocumentFile(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { name: true, mimeType: true, storageKey: true, base64Data: true },
  });
  if (!doc) return { error: "Documento não encontrado." };

  let base64: string;
  if (doc.storageKey) {
    base64 = (await downloadBuffer(doc.storageKey)).toString("base64");
  } else if (doc.base64Data) {
    base64 = doc.base64Data.split(",").pop() || "";
  } else {
    return { error: "Arquivo indisponível." };
  }
  return { success: true, data: { name: doc.name, mimeType: doc.mimeType || "application/pdf", base64 } };
}

export const deleteProjectDocument = adminAction
  .inputSchema(z.object({ documentId: z.string().min(1) }))
  .action(async ({ parsedInput: { documentId }, ctx: { session } }) => {
    const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { id: true, storageKey: true, projectId: true } });
    if (!doc) return { error: "Documento não encontrado." };
    // Contrato vinculado a um aporte deixa de valer para o investidor
    await prisma.investment.updateMany({ where: { contractUrl: documentId, contractSignedAt: null }, data: { contractUrl: null } });
    const signed = await prisma.investment.count({ where: { contractUrl: documentId } });
    if (signed > 0) return { error: "Este contrato já foi assinado pelo investidor e não pode ser excluído." };

    await prisma.document.delete({ where: { id: documentId } });
    if (doc.storageKey) await deleteObject(doc.storageKey).catch(() => {});
    await logAudit(session, "PROJECT_DOCUMENT_DELETED", "Document", documentId, { projectId: doc.projectId });
    if (doc.projectId) revalidatePath(`/admin/projetos/${doc.projectId}`);
    return { success: true };
  });

// ==================== GERAÇÃO DO CONTRATO PELO MODELO ====================

export const generateProjectContract = adminAction
  .inputSchema(z.object({ projectId: z.string().min(1), investmentId: z.string().optional() }))
  .action(async ({ parsedInput: { projectId, investmentId }, ctx: { session } }) => {
    const project = await prisma.fundingProject.findUnique({
      where: { id: projectId },
      include: {
        owner: true,
        operations: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!project) return { error: "Projeto não encontrado." };

    const investment = investmentId
      ? await prisma.investment.findUnique({ where: { id: investmentId }, include: { user: true, operation: true } })
      : null;
    if (investmentId && (!investment || investment.operation.projectId !== projectId)) {
      return { error: "Aporte não pertence a este projeto." };
    }

    const operation = investment?.operation ?? project.operations[0] ?? null;
    const config = await getSystemConfig();
    const tplRow = await prisma.systemConfig.findFirst({ orderBy: { createdAt: "desc" }, select: { contractTemplate: true } });
    const template = tplRow?.contractTemplate || DEFAULT_CONTRACT_TEMPLATE;
    const owner = project.owner;
    const investor = investment?.user ?? null;

    const text = fillContractTemplate(template, {
      empresa_razao_social: config.companyName,
      empresa_cnpj: formatCpfCnpj((config as { companyCnpj?: string | null }).companyCnpj),
      tomador_razao_social: owner ? owner.companyName || owner.name : null,
      tomador_cnpj: formatCpfCnpj(owner?.cpfCnpj),
      tomador_responsavel: owner?.name,
      tomador_endereco: owner ? formatAddress(owner) : null,
      investidor_nome: investor ? investor.companyName || investor.name : null,
      investidor_cpf_cnpj: formatCpfCnpj(investor?.cpfCnpj),
      investidor_endereco: investor ? formatAddress(investor) : null,
      projeto_nome: project.name,
      produto_categoria: project.productCategory,
      produto_descricao: project.description,
      operacao_codigo: operation?.operationCode,
      valor_captacao: operation ? formatBRL(operation.totalAmount) : null,
      valor_aporte: investment ? formatBRL(investment.amount) : null,
      split_investidor: `${Math.round((project.profitSplitPct <= 1 ? project.profitSplitPct * 100 : project.profitSplitPct))}%`,
      prazo_meses: operation?.expectedMonths ? String(operation.expectedMonths) : null,
      data_hoje: new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }),
    });

    const reference = `${operation?.operationCode ?? project.name}${investor ? ` — ${investor.name}` : ""}`;
    const buffer = await generateContratoModeloPdfBuffer({ text, reference });
    const storageKey = `projects/${project.id}/contrato-${Date.now()}.pdf`;
    await uploadBuffer(storageKey, buffer, "application/pdf");

    const doc = await prisma.document.create({
      data: {
        name: `Contrato ${reference}.pdf`,
        type: "PDF",
        category: "Contrato",
        size: `${(buffer.length / 1024 / 1024).toFixed(2)} MB`,
        storageKey,
        mimeType: "application/pdf",
        projectId: project.id,
        operationId: operation?.id ?? null,
        userId: investor?.id ?? null,
      },
    });

    // Gerado para um aporte: fica disponível para o investidor assinar no portfólio
    if (investment && !investment.contractSignedAt) {
      await prisma.investment.update({ where: { id: investment.id }, data: { contractUrl: doc.id } });
      await notify(
        investment.userId,
        "Contrato Disponível",
        `O contrato da operação ${investment.operation.operationCode} (${project.name}) está disponível para assinatura no seu portfólio.`,
        "INFO",
        "notifyDocuments"
      );
    }

    await logAudit(session, "CONTRACT_GENERATED", "Document", doc.id, { projectId, investmentId: investmentId ?? null });
    revalidatePath(`/admin/projetos/${project.id}`);
    return { success: true, data: { id: doc.id } };
  });
