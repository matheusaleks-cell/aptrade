"use server";

import { prisma } from "./prisma";
import { getSession, getCurrentJti } from "./auth";
import { logAudit } from "./audit";
import { revalidatePath } from "next/cache";

// ==================== CONTA - SESSOES / DISPOSITIVOS ====================

function parseUserAgent(ua: string | null): string {
  if (!ua) return "Dispositivo desconhecido";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
    ? "Chrome"
    : /Firefox\//.test(ua)
    ? "Firefox"
    : /Safari\//.test(ua) && !/Chrome/.test(ua)
    ? "Safari"
    : "Navegador";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Mac OS/.test(ua)
    ? "macOS"
    : /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Linux/.test(ua)
    ? "Linux"
    : "Dispositivo desconhecido";
  return `${browser} · ${os}`;
}

export async function getMySessions() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const [sessions, currentJti] = await Promise.all([
    prisma.session.findMany({
      where: { userId: session.id, revokedAt: null },
      orderBy: { createdAt: "desc" },
    }),
    getCurrentJti(),
  ]);

  return {
    success: true,
    data: sessions.map((s) => ({
      id: s.id,
      device: parseUserAgent(s.userAgent),
      createdAt: s.createdAt,
      isCurrent: s.jti === currentJti,
    })),
  };
}

export async function revokeSession(sessionId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const target = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!target || target.userId !== session.id) return { error: "Sessão não encontrada." };

  await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });

  revalidatePath("/investidor/perfil");
  revalidatePath("/dono-projeto/perfil");
  return { success: true };
}

export async function revokeOtherSessions() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const currentJti = await getCurrentJti();

  await prisma.session.updateMany({
    where: { userId: session.id, revokedAt: null, ...(currentJti ? { jti: { not: currentJti } } : {}) },
    data: { revokedAt: new Date() },
  });

  revalidatePath("/investidor/perfil");
  revalidatePath("/dono-projeto/perfil");
  return { success: true };
}

// ==================== CONTA - NOTIFICACOES E PRIVACIDADE ====================

export async function getMyAccountPrefs() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      hideBalances: true,
      notifyOpportunities: true,
      notifyTransactions: true,
      notifyDocuments: true,
      deletionRequestedAt: true,
    },
  });
  if (!user) return { error: "Usuário não encontrado." };

  return { success: true, data: user };
}

export async function updateMyNotificationPrefs(prefs: {
  notifyOpportunities?: boolean;
  notifyTransactions?: boolean;
  notifyDocuments?: boolean;
}) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  await prisma.user.update({ where: { id: session.id }, data: prefs });

  revalidatePath("/investidor/perfil");
  revalidatePath("/dono-projeto/perfil");
  return { success: true };
}

export async function updateMyDisplayPrefs(prefs: { hideBalances: boolean }) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  await prisma.user.update({ where: { id: session.id }, data: prefs });

  revalidatePath("/investidor");
  revalidatePath("/investidor/portfolio");
  revalidatePath("/dono-projeto");
  return { success: true };
}

// ==================== CENTRAL DE PRIVACIDADE (LGPD) ====================

export async function exportMyData() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: {
      investments: { select: { id: true, amount: true, status: true, createdAt: true, operationId: true } },
      withdrawals: { select: { id: true, amount: true, status: true, createdAt: true } },
      documents: { select: { id: true, name: true, category: true, type: true, createdAt: true } },
      ownedProjects: { select: { id: true, name: true, status: true, createdAt: true } },
      notifications: { select: { title: true, message: true, type: true, createdAt: true }, take: 200, orderBy: { createdAt: "desc" } },
    },
  });
  if (!user) return { error: "Usuário não encontrado." };

  const { password, ...safeUser } = user;
  void password;

  await logAudit(session, "DATA_EXPORT_REQUESTED", "User", session.id);

  return { success: true, data: safeUser };
}

// ==================== NOTIFICACOES PUSH (WEB PUSH) ====================

export async function getVapidPublicKey() {
  // A chave publica VAPID nao e um segredo (e enviada ao navegador em qualquer
  // subscribe real de Web Push) — so precisa estar disponivel para o client chamar
  // pushManager.subscribe({ applicationServerKey }).
  return { success: true, data: process.env.VAPID_PUBLIC_KEY ?? null };
}

export async function savePushSubscription(sub: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  await prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    update: { userId: session.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    create: {
      userId: session.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
  });

  return { success: true };
}

export async function removePushSubscription(endpoint: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const sub = await prisma.pushSubscription.findUnique({ where: { endpoint } });
  if (sub && sub.userId === session.id) {
    await prisma.pushSubscription.delete({ where: { endpoint } });
  }

  return { success: true };
}

export async function getMyPushSubscriptionStatus(endpoint: string | null) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };
  if (!endpoint) return { success: true, data: { subscribed: false } };

  const sub = await prisma.pushSubscription.findUnique({ where: { endpoint } });
  return { success: true, data: { subscribed: !!sub && sub.userId === session.id } };
}

export async function requestAccountDeletion() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const user = await prisma.user.update({
    where: { id: session.id },
    data: { deletionRequestedAt: new Date() },
  });

  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await prisma.notification.createMany({
    data: admins.map((a) => ({
      userId: a.id,
      title: "Solicitação de exclusão de conta",
      message: `${user.name} (${user.email}) solicitou a exclusão da própria conta, conforme LGPD.`,
      type: "INFO",
    })),
  });

  await logAudit(session, "ACCOUNT_DELETION_REQUESTED", "User", session.id);

  return { success: true };
}
