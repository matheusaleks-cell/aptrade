"use server";

import { prisma } from "./prisma";
import { authAction, adminAction } from "./safe-action";
import { z } from "zod";
import { authenticator } from "./totp";
import QRCode from "qrcode";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { logAudit } from "./audit";

// Gera e inicia a configuração do 2FA
export const startTotpEnrollment = authAction
  .action(async ({ ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { email: true, totpEnabled: true },
    });

    if (!user) return { error: "Usuário não encontrado." };
    if (user.totpEnabled) return { error: "2FA já está ativado." };

    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, "APTRADE", secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

    // Salva o segredo temporariamente no banco (totpEnabled continua false)
    await prisma.user.update({
      where: { id: session.id },
      data: { totpSecret: secret },
    });

    return { success: true, data: { secret, qrCodeDataUrl } };
  });

// Confirma a configuração e ativa o 2FA
export const confirmTotpEnrollment = authAction
  .inputSchema(
    z.object({
      token: z.string().min(6).max(6),
    })
  )
  .action(async ({ parsedInput: { token }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { totpSecret: true, totpEnabled: true },
    });

    if (!user || !user.totpSecret) return { error: "2FA não foi iniciado." };
    if (user.totpEnabled) return { error: "2FA já ativado." };

    const isValid = authenticator.verify({ token, secret: user.totpSecret });
    if (!isValid) return { error: "Código inválido." };

    // Gera 10 códigos de recuperação curtos (ex: 8 caracteres hex)
    const rawRecoveryCodes: string[] = [];
    const hashedRecoveryCodes: string[] = [];

    for (let i = 0; i < 10; i++) {
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      rawRecoveryCodes.push(code);
      hashedRecoveryCodes.push(await bcrypt.hash(code, 10));
    }

    await prisma.user.update({
      where: { id: session.id },
      data: {
        totpEnabled: true,
        recoveryCodes: JSON.stringify(hashedRecoveryCodes),
      },
    });

    await logAudit(session, "TOTP_ENABLED", "User", session.id);

    revalidatePath("/investidor/perfil");
    return { success: true, data: { recoveryCodes: rawRecoveryCodes } };
  });

// Desativa o 2FA
export const disableTotp = authAction
  .inputSchema(
    z.object({
      token: z.string().min(6),
      password: z.string().min(1),
    })
  )
  .action(async ({ parsedInput: { token, password }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { password: true, totpSecret: true, totpEnabled: true },
    });

    if (!user || !user.totpEnabled || !user.totpSecret) return { error: "2FA não está ativo." };

    // Verifica a senha
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return { error: "Senha incorreta." };

    // Verifica se é o token normal ou um código de recuperação
    const isValid = authenticator.verify({ token, secret: user.totpSecret });
    if (!isValid) return { error: "Código 2FA incorreto." };

    await prisma.user.update({
      where: { id: session.id },
      data: {
        totpEnabled: false,
        totpSecret: null,
        recoveryCodes: null,
      },
    });

    await logAudit(session, "TOTP_DISABLED", "User", session.id);

    revalidatePath("/investidor/perfil");
    return { success: true };
  });

// Reseta o 2FA de um usuário pelo Admin (suporte)
export const resetUserTotpAdmin = adminAction
  .inputSchema(
    z.object({
      userId: z.string().min(1),
    })
  )
  .action(async ({ parsedInput: { userId }, ctx: { session } }) => {
    await prisma.user.update({
      where: { id: userId },
      data: {
        totpEnabled: false,
        totpSecret: null,
        recoveryCodes: null,
      },
    });

    await logAudit(session, "TOTP_RESET_BY_ADMIN", "User", userId);
    return { success: true };
  });
