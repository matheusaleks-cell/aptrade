import { prisma } from "./prisma";
import { Resend } from "resend";
import webpush from "web-push";
import React from "react";
import { TransactionMail } from "./email/templates";

const resend = new Resend(process.env.RESEND_API_KEY || "re_mock_api_key");

// VAPID keys para Web Push
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    "mailto:suporte@aptrade.com.br",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export async function notify(
  userId: string,
  title: string,
  message: string,
  type: string = "INFO",
  prefGate?: "notifyTransactions" | "notifyDocuments" | "notifyOpportunities"
): Promise<void> {
  try {
    // 1. Verificar preferências de privacidade do usuário no banco
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        name: true,
        role: true,
        notifyTransactions: true,
        notifyDocuments: true,
        notifyOpportunities: true
      },
    });

    if (!user) return;

    // Filtragem com base em preferências de notificação
    if (prefGate && !user[prefGate]) {
      return;
    }

    // 2. Gravar notificação in-app no banco (Sempre ativa)
    await prisma.notification.create({
      data: { userId, title, message, type },
    });

    // 3. Enviar E-mail (via Resend) se houver API Key e o email estiver disponível
    if (process.env.RESEND_API_KEY) {
      try {
        await resend.emails.send({
          from: "APTRADE <notificacoes@aptrade.com.br>",
          to: user.email,
          subject: title,
          react: React.createElement(TransactionMail, {
            userName: user.name,
            title,
            message,
            actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/investidor`,
          }),
        });
      } catch (err) {
        console.error("[notify] Erro ao enviar e-mail via Resend:", err);
      }
    }

    // 4. Enviar Web Push (via web-push)
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId },
      });

      for (const sub of subscriptions) {
        try {
          const pushConfig = {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          };

          await webpush.sendNotification(
            pushConfig,
            JSON.stringify({ title, message, type, role: user.role })
          );
        } catch (err: any) {
          console.error("[notify] Erro ao enviar web push:", err);
          // Se a assinatura for inválida ou expirou, podemos limpá-la
          if (err.statusCode === 410 || err.statusCode === 404) {
            await prisma.pushSubscription.delete({ where: { id: sub.id } });
          }
        }
      }
    }
  } catch (err) {
    console.error("[notify] Erro geral na central de notificações:", err);
  }
}

export async function notifyAllAdmins(title: string, message: string, type: string = "INFO"): Promise<void> {
  try {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length === 0) return;
    
    // Como são admins, mandamos in-app em lote
    await prisma.notification.createMany({
      data: admins.map((a) => ({ userId: a.id, title, message, type })),
    });
  } catch (err) {
    console.error("[notifyAllAdmins] Erro ao notificar admins:", err);
  }
}
