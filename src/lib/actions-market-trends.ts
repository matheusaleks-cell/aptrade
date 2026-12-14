"use server";

// Radar de Mercado (Fase 5 do PLANO_COMPLETUDE_APTRADE.md): tendencias de produto do
// Mercado Livre para investidores (visao de mercado por categoria) e tomadores (visao
// operacional do que esta em alta na propria categoria). Nenhuma chamada a API do
// Mercado Livre acontece no caminho de request de usuario final — tudo lido do cache
// (MarketTrendSnapshot), populado pelo job semanal em src/app/api/inngest/route.ts.
//
// Nota de escopo: o endpoint publico /trends do Mercado Livre devolve so uma lista
// ranqueada de termos em alta (sem volume/percentual numerico), entao "crescimento"
// aqui e o historico semanal dos termos em alta por categoria, nao um grafico
// numerico de %.

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { adminAction } from "./safe-action";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { MlTrendItem, MlProduct } from "./mercadolivre";

const MAX_KEYWORDS = 10;

// Formato gravado pelo job (src/app/api/inngest/route.ts): cada termo em alta do
// /trends, enriquecido com os produtos reais que aparecem para ele no /search.
type EnrichedTrendItem = MlTrendItem & { products?: MlProduct[] };

export interface TrendKeyword {
  keyword: string;
  products: MlProduct[];
}

function parseTopTrends(payloadJson: string): TrendKeyword[] {
  try {
    const items = JSON.parse(payloadJson) as EnrichedTrendItem[];
    // Coletas antigas podiam conter anúncios gerados (id "MLB-ENRICHED-…"), não reais: descartados.
    return items.slice(0, MAX_KEYWORDS).map((i) => ({
      keyword: i.keyword,
      products: (i.products ?? []).filter((p) => !String(p.id).startsWith("MLB-ENRICHED-")),
    }));
  } catch {
    return [];
  }
}

// ==================== ADMIN - MAPEAMENTO DE CATEGORIAS ====================

export async function getCategoryMappings() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const mappings = await prisma.productCategoryMapping.findMany({
    orderBy: { internalCategory: "asc" },
  });

  return { success: true, data: mappings };
}

// Categorias internas já usadas em projetos — só para sugerir no autocomplete do
// formulário de mapeamento, evitando o admin digitar um valor com grafia diferente.
export async function getDistinctProductCategories() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const projects = await prisma.fundingProject.findMany({
    select: { productCategory: true },
    distinct: ["productCategory"],
    orderBy: { productCategory: "asc" },
  });

  return { success: true, data: projects.map((p) => p.productCategory) };
}

const upsertCategoryMappingSchema = z.object({
  id: z.string().optional(),
  internalCategory: z.string().min(1, "Categoria interna é obrigatória."),
  mlSiteId: z.string().min(1).default("MLB"),
  mlCategoryId: z.string().min(1, "ID da categoria no Mercado Livre é obrigatório."),
});

export const upsertCategoryMapping = adminAction
  .inputSchema(upsertCategoryMappingSchema)
  .action(async ({ parsedInput: { id, ...data }, ctx: { session } }) => {
    try {
      const mapping = id
        ? await prisma.productCategoryMapping.update({ where: { id }, data })
        : await prisma.productCategoryMapping.create({ data });

      await logAudit(session, AUDIT.CATEGORY_MAPPING_UPSERTED, "ProductCategoryMapping", mapping.id, data);

      revalidatePath("/admin/configuracoes");
      return { success: true, data: mapping };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Essa categoria interna já está mapeada." };
      }
      return { error: "Erro ao salvar mapeamento." };
    }
  });

export const deleteCategoryMapping = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    await prisma.productCategoryMapping.delete({ where: { id } });

    await logAudit(session, AUDIT.CATEGORY_MAPPING_DELETED, "ProductCategoryMapping", id);

    revalidatePath("/admin/configuracoes");
    return { success: true };
  });

// ==================== LEITURA — INVESTIDOR / TOMADOR ====================

export interface CategoryTrend {
  internalCategory: string;
  mlCategoryId: string;
  trends: TrendKeyword[];
  fetchedAt: Date;
}

// Categorias com projeto ativo na APTRADE (comparadas ao radar de mercado geral)
async function getActiveInternalCategories(): Promise<string[]> {
  const projects = await prisma.fundingProject.findMany({
    where: { status: "ACTIVE" },
    select: { productCategory: true },
    distinct: ["productCategory"],
  });
  return projects.map((p) => p.productCategory);
}

async function getLatestSnapshotsByCategory(mappings: { internalCategory: string; mlSiteId: string; mlCategoryId: string }[]) {
  const results: CategoryTrend[] = [];

  for (const mapping of mappings) {
    const snapshot = await prisma.marketTrendSnapshot.findFirst({
      where: { mlSiteId: mapping.mlSiteId, mlCategoryId: mapping.mlCategoryId },
      orderBy: { fetchedAt: "desc" },
    });
    if (!snapshot) continue;

    results.push({
      internalCategory: mapping.internalCategory,
      mlCategoryId: mapping.mlCategoryId,
      trends: parseTopTrends(snapshot.payloadJson),
      fetchedAt: snapshot.fetchedAt,
    });
  }

  return results;
}

// Escopo automático: qualquer usuário autenticado (investidor) vê o radar geral,
// com destaque para as categorias onde a APTRADE já tem projetos ativos.
export async function getMarketTrendsForInvestor() {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const [mappings, activeCategories] = await Promise.all([
    prisma.productCategoryMapping.findMany(),
    getActiveInternalCategories(),
  ]);

  const trends = await getLatestSnapshotsByCategory(mappings);
  const activeSet = new Set(activeCategories);

  return {
    success: true,
    data: trends.map((t) => ({ ...t, isActiveCategory: activeSet.has(t.internalCategory) })),
  };
}

// Escopo travado na categoria do próprio projeto do tomador (checagem de ownership).
export async function getMarketTrendsForOwner(projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Não autorizado." };

  const project = await prisma.fundingProject.findFirst({
    where: { id: projectId, ownerId: session.id },
    select: { productCategory: true },
  });
  if (!project) return { error: "Projeto não encontrado ou acesso não autorizado." };

  const mapping = await prisma.productCategoryMapping.findUnique({
    where: { internalCategory: project.productCategory },
  });
  if (!mapping) return { success: true, data: null };

  const [trend] = await getLatestSnapshotsByCategory([mapping]);
  return { success: true, data: trend ?? null };
}

export async function getCategoryTrendHistory(mlCategoryId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const snapshots = await prisma.marketTrendSnapshot.findMany({
    where: { mlCategoryId },
    orderBy: { fetchedAt: "desc" },
    take: 12,
  });

  return {
    success: true,
    data: snapshots.map((s) => ({
      fetchedAt: s.fetchedAt,
      trends: parseTopTrends(s.payloadJson),
    })),
  };
}

// ==================== SIMULADOR DE MARGEM DE IMPORTAÇÃO & COLETA SOB DEMANDA ====================

export interface ImportMarginResult {
  retailPriceBrl: number;
  usdRate: number;
  fobUsd: number;
  fobBrl: number;
  landedCostBrl: number;
  mlCommissionBrl: number;
  salesTaxBrl: number;
  netProfitBrl: number;
  netMarginPercent: number;
  netProfitDirectBrl: number;
  netMarginDirectPercent: number;
}

export async function calculateImportMargin(retailPriceBrl: number): Promise<ImportMarginResult> {
  const config = await prisma.systemConfig.findFirst();
  const { getUsdExchangeRate } = await import("./mercadolivre");
  const usdRate = await getUsdExchangeRate();

  const ii = config?.iiRate ?? 0.18;
  const pis = config?.pisRate ?? 0.021;
  const cofins = config?.cofinsRate ?? 0.0965;
  const icms = config?.icmsRate ?? 0.18;
  const salesTax = config?.salesTaxRate ?? 0.08;

  // Estimativa FOB inteligente de acordo com o valor final de mercado do produto no Brasil:
  // - Produtos Premium (>= R$ 3.000, ex: Galaxy Z Flip, iPhone Pro): custo FOB de fábrica é ~40% do preço de varejo brasileiro
  // - Produtos Intermediários (R$ 800 a R$ 3.000, ex: Poco, Xiaomi, Smart TV): custo FOB é ~30% do preço de varejo
  // - Acessórios / Pequenos (< R$ 800, ex: cabos, adaptadores, capas): custo FOB é ~20% do preço de varejo
  let fobRatio = 0.20;
  if (retailPriceBrl >= 3000) {
    fobRatio = 0.40;
  } else if (retailPriceBrl >= 800) {
    fobRatio = 0.30;
  }

  const fobBrl = retailPriceBrl * fobRatio;
  const fobUsd = fobBrl / usdRate;

  // Custo de Importação Postado (Landed Cost): FOB + Impostos de Importação (II, PIS, COFINS, ICMS) + Frete/Despacho (~10% FOB)
  const importTaxesMultiplier = 1 + ii + pis + cofins + icms + 0.10;
  const landedCostBrl = fobBrl * importTaxesMultiplier;

  // Custos de Comercialização
  const mlCommissionBrl = retailPriceBrl * 0.14; // ~14% comissão média ML
  const salesTaxBrl = retailPriceBrl * salesTax;

  // Canal 1: Mercado Livre (Comissão 14%)
  const netProfitBrl = retailPriceBrl - landedCostBrl - mlCommissionBrl - salesTaxBrl;
  const netMarginPercent = retailPriceBrl > 0 ? (netProfitBrl / retailPriceBrl) * 100 : 0;

  // Canal 2: Loja Própria / Venda Direta (Sem Comissão ML 0%)
  const netProfitDirectBrl = retailPriceBrl - landedCostBrl - salesTaxBrl;
  const netMarginDirectPercent = retailPriceBrl > 0 ? (netProfitDirectBrl / retailPriceBrl) * 100 : 0;

  return {
    retailPriceBrl,
    usdRate,
    fobUsd,
    fobBrl,
    landedCostBrl,
    mlCommissionBrl,
    salesTaxBrl,
    netProfitBrl,
    netMarginPercent,
    netProfitDirectBrl,
    netMarginDirectPercent,
  };
}


// Disparo manual da coleta de tendências pelo Admin (sem esperar a segunda-feira/cron)
export const triggerMarketTrendCollection = adminAction.action(async ({ ctx: { session } }) => {
  try {
    const mappings = await prisma.productCategoryMapping.findMany();
    if (mappings.length === 0) {
      return { error: "Nenhuma categoria mapeada para coleta. Mapeie categorias na aba 'Radar de Mercado' em Configurações." };
    }

    const clientId = process.env.ML_CLIENT_ID;
    const clientSecret = process.env.ML_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return { error: "Credenciais do Mercado Livre (ML_CLIENT_ID / ML_CLIENT_SECRET) não estão configuradas no arquivo .env." };
    }


    const { getAccessToken, fetchCategoryTrends, searchProducts } = await import("./mercadolivre");
    const token = await getAccessToken();

    let collected = 0;
    let failed = 0;

    for (const mapping of mappings) {
      try {
        const trends = await fetchCategoryTrends(mapping.mlSiteId, mapping.mlCategoryId, token);
        const enriched = await Promise.all(
          trends.slice(0, 10).map(async (trend) => {
            try {
              const products = await searchProducts(mapping.mlSiteId, trend.keyword, token, 4);
              return { ...trend, products };
            } catch {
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
        collected++;
      } catch (e) {
        console.error(`[triggerMarketTrendCollection] Erro na categoria ${mapping.internalCategory}:`, e);
        failed++;
      }
    }

    await logAudit(session, AUDIT.MARKET_TRENDS_COLLECTED_MANUALLY, "MarketTrendSnapshot", undefined, { collected, failed });
    revalidatePath("/admin/mercado");
    revalidatePath("/investidor/mercado");

    return {
      success: true,
      message: `Coleta executada com sucesso! (${collected} categorias atualizadas${failed > 0 ? `, ${failed} falharam` : ""}).`,
    };
  } catch (err: any) {
    return { error: err.message || "Falha ao executar coleta manual no Mercado Livre." };
  }
});


