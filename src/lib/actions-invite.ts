"use server";

import crypto from "crypto";
import React from "react";
import { Resend } from "resend";
import { headers } from "next/headers";
import { prisma } from "./prisma";
import { getSession, hashPassword, createToken, setSessionCookie, type SessionUser } from "./auth";
import { getSystemConfig } from "./actions";
import { isValidCpfCnpj } from "./cpf-cnpj";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { TransactionMail } from "./email/templates";

const resend = new Resend(process.env.RESEND_API_KEY || "re_mock_api_key");
const INVITE_TTL_DAYS = 7;

// ==================== CADASTRO INLINE + CONVITE DE ACESSO ====================
// Usado pelo popup de cadastro do simulador para criar investidor/tomador na hora,
// sem senha temporaria em texto puro: manda um link de definicao de senha por e-mail.

export async function createUserWithInvite(params: {
  role: "INVESTOR" | "PROJECT_OWNER";
  name: string;
  email: string;
  phone?: string;
  cpfCnpj?: string;
}): Promise<{ userId: string } | { error: string }> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  if (!name) return { error: "Nome é obrigatório." };
  if (!email) return { error: "E-mail é obrigatório." };
  if (!isValidCpfCnpj(params.cpfCnpj)) return { error: "CPF/CNPJ inválido." };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: `Já existe um usuário cadastrado com o e-mail ${email}.` };

  const randomPassword = crypto.randomBytes(32).toString("hex");
  const hashedPassword = await hashPassword(randomPassword);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: params.role,
        phone: params.phone || null,
        cpfCnpj: params.cpfCnpj || null,
        approved: false,
      },
    });

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.accessInviteToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    await sendInviteEmail(user.email, user.name, token);
    await logAudit(session, AUDIT.INVITE_CREATED, "User", user.id, { role: params.role, email: user.email });

    return { userId: user.id };
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "E-mail ou CPF/CNPJ já está em uso." };
    return { error: "Erro ao criar cadastro." };
  }
}

async function sendInviteEmail(email: string, name: string, token: string) {
  const url = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/definir-senha?token=${token}`;

  if (!process.env.RESEND_API_KEY) {
    // Sem chave do Resend (dev local): loga o link em vez de falhar silenciosamente.
    console.log(`[actions-invite] Link de acesso para ${email}: ${url}`);
    return;
  }

  try {
    await resend.emails.send({
      from: "APTRADE <notificacoes@aptrade.com.br>",
      to: email,
      subject: "Bem-vindo(a) à APTRADE — defina sua senha de acesso",
      react: React.createElement(TransactionMail, {
        userName: name,
        title: "Seu acesso ao Portal APTRADE",
        message:
          "Uma proposta foi preparada para você. Para acompanhá-la e decidir sobre ela, defina sua senha de acesso clicando no botão abaixo. Este link expira em 7 dias.",
        actionUrl: url,
        actionLabel: "Definir Senha e Acessar",
      }),
    });
  } catch (err) {
    console.error("[actions-invite] Erro ao enviar e-mail de convite:", err);
  }
}

export async function validateInviteToken(token: string) {
  if (!token) return { error: "Convite inválido." };

  const invite = await prisma.accessInviteToken.findUnique({
    where: { token },
    include: { user: { select: { name: true, email: true, role: true } } },
  });

  if (!invite) return { error: "Convite inválido." };
  if (invite.usedAt) return { error: "Este convite já foi utilizado. Faça login normalmente." };
  if (invite.expiresAt.getTime() < Date.now()) {
    return { error: "Este convite expirou. Peça para a APTRADE reenviar seu acesso." };
  }

  return { success: true, data: invite.user };
}

export async function setPasswordFromInvite(
  token: string,
  newPassword: string
): Promise<{ error: string } | { success: true; data: { role: string } }> {
  if (!newPassword || newPassword.length < 6) {
    return { error: "A senha deve ter pelo menos 6 caracteres." };
  }

  const invite = await prisma.accessInviteToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!invite) return { error: "Convite inválido." };
  if (invite.usedAt) return { error: "Este convite já foi utilizado. Faça login normalmente." };
  if (invite.expiresAt.getTime() < Date.now()) {
    return { error: "Este convite expirou. Peça para a APTRADE reenviar seu acesso." };
  }

  const hashedPassword = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: invite.userId }, data: { password: hashedPassword } }),
    prisma.accessInviteToken.update({ where: { id: invite.id }, data: { usedAt: new Date() } }),
  ]);

  const sessionUser: SessionUser = {
    id: invite.user.id,
    email: invite.user.email,
    name: invite.user.name,
    role: invite.user.role,
    approved: invite.user.approved,
  };

  const systemConfig = await getSystemConfig();
  const jti = crypto.randomUUID();
  const jwtToken = createToken(sessionUser, jti, systemConfig.sessionDurationDays);
  const userAgent = (await headers()).get("user-agent") || undefined;
  await prisma.session.create({ data: { userId: invite.user.id, jti, userAgent: userAgent || null } });
  await setSessionCookie(jwtToken, systemConfig.sessionDurationDays);

  return { success: true, data: { role: invite.user.role } };
}
