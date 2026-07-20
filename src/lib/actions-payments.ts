"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { notify, notifyAllAdmins } from "./notify";
import { uploadBuffer } from "./storage";
import { generatePixStatic } from "./pix";
import { revalidatePath } from "next/cache";

// ==================== COBRANÇAS PONTUAIS (PaymentRequest) ====================
// Cobrir qualquer pagamento fora do aporte inicial (reforço de capital, custo extra
// de nacionalização etc.), com comprovante anexado pelo pagador e confirmação do admin.

export async function createPaymentRequest(params: {
  operationId: string;
  requestedForId: string;
  title: string;
  amount: number;
  dueDate?: string;
  notes?: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const title = params.title.trim();
  if (!title) return { error: "Informe um título para a cobrança." };
  if (!(params.amount > 0)) return { error: "O valor deve ser positivo." };

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: params.operationId },
    select: { id: true, projectId: true, operationCode: true },
  });
  if (!operation) return { error: "Operação não encontrada." };

  const requestedFor = await prisma.user.findUnique({
    where: { id: params.requestedForId },
    select: { id: true },
  });
  if (!requestedFor) return { error: "Usuário não encontrado." };

  const paymentRequest = await prisma.paymentRequest.create({
    data: {
      operationId: operation.id,
      requestedForId: requestedFor.id,
      title,
      amount: params.amount,
      dueDate: params.dueDate ? new Date(params.dueDate) : null,
      notes: params.notes || null,
    },
  });

  if (operation.projectId) {
    await prisma.projectTimelineEvent.create({
      data: {
        projectId: operation.projectId,
        type: "PAYMENT_REQUESTED",
        title: `Nova cobrança: ${title}`,
        message: `Valor de R$ ${params.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} solicitado na operação ${operation.operationCode}.`,
        createdByUserId: session.id,
      },
    });
  }

  await notify(
    requestedFor.id,
    "Nova cobrança pendente",
    `A APTRADE registrou uma cobrança de R$ ${params.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}: ${title}.`,
    "PAGAMENTO",
    "notifyTransactions"
  );

  await logAudit(session, AUDIT.PAYMENT_REQUEST_CREATED, "PaymentRequest", paymentRequest.id, {
    amount: params.amount,
    operationId: operation.id,
  });

  revalidatePath("/admin/operacoes");
  if (operation.projectId) revalidatePath(`/admin/projetos/${operation.projectId}`);
  return { success: true, data: { id: paymentRequest.id } };
}

export async function getOperationRecipients(operationId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    select: {
      project: { select: { owner: { select: { id: true, name: true } } } },
      investments: {
        where: { status: { in: ["PENDING", "CONFIRMED", "SETTLED"] } },
        select: { user: { select: { id: true, name: true } } },
        distinct: ["userId"],
      },
    },
  });
  if (!operation) return { error: "Operação não encontrada." };

  const recipients: { id: string; name: string; role: string }[] = [];
  if (operation.project.owner) {
    recipients.push({ id: operation.project.owner.id, name: operation.project.owner.name, role: "PROJECT_OWNER" });
  }
  for (const inv of operation.investments) {
    if (!recipients.some((r) => r.id === inv.user.id)) {
      recipients.push({ id: inv.user.id, name: inv.user.name, role: "INVESTOR" });
    }
  }

  return { success: true, data: recipients };
}

export async function listPaymentRequests(operationId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    select: { id: true, project: { select: { ownerId: true } } },
  });
  if (!operation) return { error: "Operação não encontrada." };

  if (session.role !== "ADMIN") {
    const isOwner = operation.project.ownerId === session.id;
    const hasInvestment =
      session.role === "INVESTOR"
        ? await prisma.investment.findFirst({ where: { operationId, userId: session.id }, select: { id: true } })
        : null;
    if (!isOwner && !hasInvestment) return { error: "Não autorizado." };
  }

  const where = session.role === "ADMIN" ? { operationId } : { operationId, requestedForId: session.id };

  const requests = await prisma.paymentRequest.findMany({
    where,
    include: {
      requestedFor: { select: { id: true, name: true, role: true } },
      proofDocument: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: requests };
}

export async function getPaymentPix(paymentRequestId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const pr = await prisma.paymentRequest.findUnique({ where: { id: paymentRequestId } });
  if (!pr) return { error: "Cobrança não encontrada." };
  if (session.role !== "ADMIN" && pr.requestedForId !== session.id) return { error: "Não autorizado." };

  const pix = await generatePixStatic(pr.amount, pr.id);
  return { success: true, data: pix };
}

export async function submitPaymentProof(params: {
  paymentRequestId: string;
  fileName: string;
  base64Data: string;
}) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const pr = await prisma.paymentRequest.findUnique({
    where: { id: params.paymentRequestId },
    include: { operation: { select: { id: true, projectId: true, operationCode: true } } },
  });
  if (!pr) return { error: "Cobrança não encontrada." };
  if (pr.requestedForId !== session.id) return { error: "Não autorizado." };
  if (pr.status !== "PENDING" && pr.status !== "REJECTED") {
    return { error: "Esta cobrança não está aguardando comprovante." };
  }

  const storageKey = `payment-requests/${pr.id}/${Date.now()}-${params.fileName}`;
  const mimeMatch = params.base64Data.match(/^data:([^;]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : "application/pdf";
  const buffer = Buffer.from(params.base64Data.split(",")[1] || params.base64Data, "base64");
  await uploadBuffer(storageKey, buffer, mimeType);

  const doc = await prisma.document.create({
    data: {
      name: params.fileName || `Comprovante - ${pr.title}`,
      type: mimeType.startsWith("image/") ? "IMAGE" : "PDF",
      category: "Comprovante",
      storageKey,
      mimeType,
      userId: session.id,
      operationId: pr.operation.id,
    },
  });

  await prisma.paymentRequest.update({
    where: { id: pr.id },
    data: { status: "PROOF_SUBMITTED", proofDocumentId: doc.id },
  });

  if (pr.operation.projectId) {
    await prisma.projectTimelineEvent.create({
      data: {
        projectId: pr.operation.projectId,
        type: "PAYMENT_PROOF_SENT",
        title: `Comprovante enviado: ${pr.title}`,
        message: `${session.name} enviou o comprovante de pagamento da cobrança "${pr.title}".`,
        documentId: doc.id,
        createdByUserId: session.id,
      },
    });
  }

  await notifyAllAdmins(
    "Comprovante de pagamento recebido",
    `${session.name} enviou o comprovante da cobrança "${pr.title}" (operação ${pr.operation.operationCode}). Confirme o recebimento.`,
    "PAGAMENTO"
  );

  await logAudit(session, AUDIT.PAYMENT_PROOF_SUBMITTED, "PaymentRequest", pr.id, { documentId: doc.id });

  revalidatePath("/investidor/portfolio");
  revalidatePath("/dono-projeto/projetos");
  return { success: true };
}

export async function confirmPaymentReceived(paymentRequestId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const pr = await prisma.paymentRequest.findUnique({
    where: { id: paymentRequestId },
    include: { operation: { select: { projectId: true } } },
  });
  if (!pr) return { error: "Cobrança não encontrada." };
  if (pr.status !== "PROOF_SUBMITTED") return { error: "Esta cobrança ainda não tem comprovante enviado." };

  await prisma.paymentRequest.update({ where: { id: pr.id }, data: { status: "CONFIRMED" } });

  if (pr.operation.projectId) {
    await prisma.projectTimelineEvent.create({
      data: {
        projectId: pr.operation.projectId,
        type: "PAYMENT_CONFIRMED",
        title: `Pagamento confirmado: ${pr.title}`,
        message: `A APTRADE confirmou o recebimento do pagamento de R$ ${pr.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`,
        createdByUserId: session.id,
      },
    });
  }

  await notify(
    pr.requestedForId,
    "Pagamento confirmado",
    `Seu pagamento referente a "${pr.title}" foi confirmado pela APTRADE.`,
    "PAGAMENTO",
    "notifyTransactions"
  );
  await logAudit(session, AUDIT.PAYMENT_CONFIRMED, "PaymentRequest", pr.id, {});

  revalidatePath("/admin/operacoes");
  return { success: true };
}

export async function rejectPayment(paymentRequestId: string, reason?: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const pr = await prisma.paymentRequest.findUnique({ where: { id: paymentRequestId } });
  if (!pr) return { error: "Cobrança não encontrada." };
  if (pr.status !== "PROOF_SUBMITTED") return { error: "Esta cobrança não tem comprovante pendente de análise." };

  await prisma.paymentRequest.update({
    where: { id: pr.id },
    data: { status: "REJECTED", notes: reason || pr.notes },
  });

  await notify(
    pr.requestedForId,
    "Comprovante recusado",
    `O comprovante enviado para "${pr.title}" foi recusado${reason ? `: ${reason}` : "."} Envie um novo comprovante.`,
    "PAGAMENTO",
    "notifyTransactions"
  );
  await logAudit(session, AUDIT.PAYMENT_REJECTED, "PaymentRequest", pr.id, { reason });

  revalidatePath("/admin/operacoes");
  return { success: true };
}
