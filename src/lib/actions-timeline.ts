"use server";

import { prisma } from "./prisma";
import { getSession, type SessionUser } from "./auth";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { notify } from "./notify";
import { revalidatePath } from "next/cache";

// ==================== LINHA DO TEMPO DO PROJETO ====================
// Feed unico por FundingProject, visivel para o(s) investidor(es) confirmados e o
// tomador vinculados — reune aceite de proposta, cobrancas, comprovantes, mudancas
// de status logistico e atualizacoes livres postadas pelo admin.

async function canViewProjectTimeline(projectId: string, session: SessionUser): Promise<boolean> {
  if (session.role === "ADMIN") return true;

  const project = await prisma.fundingProject.findUnique({
    where: { id: projectId },
    select: {
      ownerId: true,
      operations: { select: { investments: { select: { userId: true } } } },
    },
  });
  if (!project) return false;

  if (project.ownerId === session.id) return true;
  return project.operations.some((op) => op.investments.some((inv) => inv.userId === session.id));
}

export async function getProjectTimeline(projectId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const allowed = await canViewProjectTimeline(projectId, session);
  if (!allowed) return { error: "Não autorizado." };

  const events = await prisma.projectTimelineEvent.findMany({
    where: { projectId },
    include: {
      document: { select: { id: true, name: true, category: true } },
      createdByUser: { select: { name: true, role: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: events };
}

export async function postAdminUpdate(params: {
  projectId: string;
  title: string;
  message?: string;
  documentId?: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const title = params.title.trim();
  if (!title) return { error: "Informe um título para a atualização." };

  const project = await prisma.fundingProject.findUnique({
    where: { id: params.projectId },
    select: { id: true, ownerId: true },
  });
  if (!project) return { error: "Projeto não encontrado." };

  const message = params.message?.trim() || null;

  const event = await prisma.projectTimelineEvent.create({
    data: {
      projectId: project.id,
      type: "ADMIN_UPDATE",
      title,
      message,
      documentId: params.documentId || null,
      createdByUserId: session.id,
    },
  });

  // Notifica o tomador do projeto e os investidores com aporte ativo/liquidado.
  const investorRows = await prisma.investment.findMany({
    where: { operation: { projectId: project.id }, status: { in: ["PENDING", "CONFIRMED", "SETTLED"] } },
    select: { userId: true },
    distinct: ["userId"],
  });

  const recipientIds = new Set<string>(investorRows.map((r) => r.userId));
  if (project.ownerId) recipientIds.add(project.ownerId);

  for (const userId of recipientIds) {
    await notify(userId, title, message || "Nova atualização no acompanhamento do seu projeto.", "INFO", "notifyTransactions");
  }

  await logAudit(session, AUDIT.TIMELINE_UPDATE_POSTED, "FundingProject", project.id, { title });
  revalidatePath(`/admin/projetos/${project.id}`);
  return { success: true, data: { id: event.id } };
}
