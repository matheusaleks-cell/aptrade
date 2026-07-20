import { serve } from "inngest/next";
import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notify";
import { inngest } from "@/lib/inngest";

// 1. Função de notificação em lote para oportunidades
const notifyNewOpportunity = inngest.createFunction(
  { id: "notify-new-opportunity", triggers: { event: "app/opportunity.created" } },
  async ({ event, step }: { event: { data: { operationCode: string; projectName: string } }; step: any }) => {
    const { operationCode, projectName } = event.data;

    // Busca todos os investidores que aceitam receber oportunidades
    const investors = await step.run("fetch-investors", async () => {
      return prisma.user.findMany({
        where: { role: "INVESTOR", notifyOpportunities: true },
        select: { id: true },
      });
    });

    // Dispara notificações para todos eles
    for (const inv of investors) {
      await step.run(`notify-investor-${inv.id}`, async () => {
        await notify(
          inv.id,
          "Nova Oportunidade Disponível",
          `A operação ${operationCode} (${projectName}) foi aberta para captação. Aproveite para realizar o seu aporte!`,
          "OPORTUNIDADE",
          "notifyOpportunities"
        );
      });
    }

    return { total: investors.length };
  }
);

// 2. Cron diário para marcar investimentos vencidos
const checkOverdueInvestments = inngest.createFunction(
  { id: "check-overdue-investments", triggers: { cron: "0 6 * * *" } }, // Todo dia às 06:00
  async ({ step }: { step: any }) => {
    const today = new Date();

    const overdueInvestments = await step.run("fetch-overdue-investments", async () => {
      // Investimentos CONFIRMED associados a operações cujo closeDate já passou
      return prisma.investment.findMany({
        where: {
          status: "CONFIRMED",
          operation: {
            closeDate: { lt: today },
          },
        },
        include: {
          user: { select: { name: true } },
          operation: { select: { operationCode: true } },
        },
      });
    });

    for (const inv of overdueInvestments) {
      await step.run(`notify-overdue-investor-${inv.id}`, async () => {
        await notify(
          inv.userId,
          "Aviso de Operação Finalizada",
          `O prazo estimado da operação ${inv.operation.operationCode} foi concluído. Os cálculos de rendimentos e repasses estão sendo processados pela equipe administrativa.`,
          "INFO",
          "notifyTransactions"
        );
      });
    }

    return { total: overdueInvestments.length };
  }
);

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    notifyNewOpportunity,
    checkOverdueInvestments,
  ],
});
