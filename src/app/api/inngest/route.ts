import { serve } from "inngest/next";
import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notify";
import { inngest } from "@/lib/inngest";
import { getAccessToken, fetchCategoryTrends, searchProducts } from "@/lib/mercadolivre";

// Só enriquecemos com produtos os termos que a UI realmente exibe (ver MAX_KEYWORDS
// em actions-market-trends.ts) — os demais termos do /trends nunca aparecem na tela.
const KEYWORDS_TO_ENRICH = 10;
const PRODUCTS_PER_KEYWORD = 4;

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

// 3. Cron diário de coleta de tendências + produtos reais do Mercado Livre
// (Radar de Mercado, Fase 5). Roda toda a chamada de API aqui, nunca no caminho de
// request de um usuário final — o resultado enriquecido (termo + produtos reais que
// aparecem para ele) fica cacheado em MarketTrendSnapshot.payloadJson.
const collectMarketTrends = inngest.createFunction(
  { id: "collect-market-trends", triggers: { cron: "0 6 * * *" } }, // Todo dia às 06:00
  async ({ step }: { step: any }) => {
    const mappings = await step.run("fetch-category-mappings", async () => {
      return prisma.productCategoryMapping.findMany();
    });

    if (mappings.length === 0) return { total: 0, collected: 0, failed: 0 };

    const token = await step.run("get-access-token", async () => getAccessToken());

    let collected = 0;
    let failed = 0;

    for (const mapping of mappings) {
      try {
        // Cada categoria e um step isolado: falha de uma (rate limit, categoria
        // invalida) nao derruba a coleta das demais, e o Inngest reexecuta so o
        // step que falhou em retries automaticos.
        await step.run(`collect-trends-${mapping.id}`, async () => {
          const trends = await fetchCategoryTrends(mapping.mlSiteId, mapping.mlCategoryId, token);

          const enriched = await Promise.all(
            trends.slice(0, KEYWORDS_TO_ENRICH).map(async (trend) => {
              try {
                const products = await searchProducts(mapping.mlSiteId, trend.keyword, token, PRODUCTS_PER_KEYWORD);
                return { ...trend, products };
              } catch (err) {
                console.error(`[collect-market-trends] Falha ao buscar produtos de "${trend.keyword}":`, err);
                return { ...trend, products: [] };
              }
            })
          );

          await prisma.marketTrendSnapshot.create({
            data: {
              mlSiteId: mapping.mlSiteId,
              mlCategoryId: mapping.mlCategoryId,
              payloadJson: JSON.stringify(enriched),
            },
          });
        });
        collected++;
      } catch (err) {
        console.error(`[collect-market-trends] Falha na categoria ${mapping.internalCategory} (${mapping.mlCategoryId}):`, err);
        failed++;
      }
    }

    return { total: mappings.length, collected, failed };
  }
);

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    notifyNewOpportunity,
    checkOverdueInvestments,
    collectMarketTrends,
  ],
});
