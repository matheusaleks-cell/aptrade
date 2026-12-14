import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  // NEXT_PHASE === "phase-production-build" durante `next build` — nesse momento o
  // segredo real ainda pode nao estar disponivel no ambiente local/CI de build. So
  // falhamos quando o app efetivamente sobe (next start / runtime de producao).
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("JWT_SECRET nao configurado — abortando boot em producao.");
  }
  console.warn("[auth] JWT_SECRET ausente — usando fallback APENAS em desenvolvimento.");
}
const SECRET = JWT_SECRET ?? "aptrade-dev-only-secret";
const COOKIE_NAME = "aptrade-token";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  approved: boolean;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function createToken(user: SessionUser, jti: string, expiresInDays: number = 7): string {
  return jwt.sign({ ...user, jti }, SECRET, { expiresIn: `${expiresInDays}d` });
}

export function verifyToken(token: string): (SessionUser & { jti?: string }) | null {
  try {
    return jwt.verify(token, SECRET) as SessionUser & { jti?: string };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  // Sessao pode ter sido revogada manualmente (ex: "Encerrar sessao" em Seguranca)
  if (payload.jti) {
    const session = await prisma.session.findUnique({ where: { jti: payload.jti } });
    if (!session || session.revokedAt) return null;
  }

  return payload;
}

export async function setSessionCookie(token: string, maxAgeDays: number = 7) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * maxAgeDays,
    path: "/",
  });
}

export async function getCurrentJti(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  return payload?.jti ?? null;
}

export async function clearSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const payload = verifyToken(token);
    if (payload?.jti) {
      await prisma.session.updateMany({
        where: { jti: payload.jti },
        data: { revokedAt: new Date() },
      }).catch(() => {});
    }
  }
  cookieStore.delete(COOKIE_NAME);
}

async function getAuthSecurityConfig() {
  const config = await prisma.systemConfig.findFirst({ orderBy: { createdAt: "desc" } });
  return {
    sessionDurationDays: config?.sessionDurationDays ?? 7,
    maxLoginAttempts: config?.maxLoginAttempts ?? 5,
    lockoutMinutes: config?.lockoutMinutes ?? 15,
  };
}

import { authenticator } from "./totp";

export function createPendingTotpToken(userId: string): string {
  return jwt.sign({ userId, purpose: "totp-pending" }, SECRET, { expiresIn: "5m" });
}

export function verifyPendingTotpToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, SECRET) as { userId: string; purpose: string };
    if (payload.purpose === "totp-pending") {
      return payload.userId;
    }
    return null;
  } catch {
    return null;
  }
}

export type AuthOutcome =
  | { user: SessionUser; token: string; mustChangePassword: boolean }
  | { requiresTotp: true; pendingToken: string }
  | { error: "invalid" }
  | { error: "locked"; lockedUntil: Date };

export async function authenticateUser(
  email: string,
  password: string,
  userAgent?: string
): Promise<AuthOutcome> {
  const config = await getAuthSecurityConfig();
  // O campo aceita e-mail ou usuário (ex.: matheus.souza)
  const login = email.trim().toLowerCase();
  const user = await prisma.user.findFirst({
    where: login.includes("@") ? { email: login } : { OR: [{ username: login }, { email: login }] },
  });
  if (!user) return { error: "invalid" };

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return { error: "locked", lockedUntil: user.lockedUntil };
  }

  const valid = await verifyPassword(password, user.password);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    if (attempts >= config.maxLoginAttempts) {
      const lockedUntil = new Date(Date.now() + config.lockoutMinutes * 60_000);
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil },
      });
      return { error: "locked", lockedUntil };
    }
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: attempts } });
    return { error: "invalid" };
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  if (user.totpEnabled) {
    const pendingToken = createPendingTotpToken(user.id);
    return { requiresTotp: true, pendingToken };
  }

  const sessionUser: SessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    approved: user.approved,
  };

  const jti = crypto.randomUUID();
  const token = createToken(sessionUser, jti, config.sessionDurationDays);
  await prisma.session.create({
    data: { userId: user.id, jti, userAgent: userAgent || null },
  });

  return { user: sessionUser, token, mustChangePassword: user.mustChangePassword };
}

/** Rota de troca obrigatória quando a senha ainda é provisória; null se está tudo certo. */
export async function mustChangePasswordRedirect(userId: string): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { mustChangePassword: true } });
  return u?.mustChangePassword ? "/trocar-senha" : null;
}

export type CompleteTotpLoginOutcome =
  | { success: true; user: SessionUser; token: string }
  | { error: string };

export async function completeTotpLogin(
  pendingToken: string,
  token2fa: string,
  userAgent?: string
): Promise<CompleteTotpLoginOutcome> {
  const userId = verifyPendingTotpToken(pendingToken);
  if (!userId) return { error: "Sessão expirada ou inválida." };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, approved: true, totpSecret: true, recoveryCodes: true },
  });

  if (!user || !user.totpSecret) return { error: "Usuário não configurado para 2FA." };

  // 1. Tentar validar o token TOTP normal
  let isValid = authenticator.verify({ token: token2fa, secret: user.totpSecret });

  // 2. Se não for válido, tentar validar códigos de recuperação
  if (!isValid && user.recoveryCodes) {
    const recoveryCodes: string[] = JSON.parse(user.recoveryCodes);
    let matchedIndex = -1;

    for (let i = 0; i < recoveryCodes.length; i++) {
      const isMatch = await bcrypt.compare(token2fa.toUpperCase(), recoveryCodes[i]);
      if (isMatch) {
        matchedIndex = i;
        break;
      }
    }

    if (matchedIndex !== -1) {
      isValid = true;
      recoveryCodes.splice(matchedIndex, 1);
      await prisma.user.update({
        where: { id: userId },
        data: { recoveryCodes: JSON.stringify(recoveryCodes) },
      });
      await logAudit(
        { id: user.id, name: user.name, email: user.email },
        AUDIT.TOTP_RECOVERY_CODE_USED,
        "User",
        user.id,
        { remainingCodes: recoveryCodes.length }
      );
    }
  }

  if (!isValid) return { error: "Código incorreto." };

  const config = await getAuthSecurityConfig();
  const sessionUser: SessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    approved: user.approved,
  };

  const jti = crypto.randomUUID();
  const sessionToken = createToken(sessionUser, jti, config.sessionDurationDays);
  await prisma.session.create({
    data: { userId: user.id, jti, userAgent: userAgent || null },
  });

  return { success: true, user: sessionUser, token: sessionToken };
}

