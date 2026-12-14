"use client";

import { useState } from "react";
import { getCategoryTrendHistory, triggerMarketTrendCollection } from "@/lib/actions-market-trends";
import { TrendingUp, ChevronDown, Flame, Clock, ExternalLink, RefreshCw, Search, Calculator, ShieldCheck, DollarSign, Layers, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

interface Product {
  id: string;
  title: string;
  price: number;
  currencyId: string;
  thumbnail: string;
  permalink: string;
  soldQuantity?: number;
  originalPrice?: number;
  freeShipping?: boolean;
  installmentsText?: string;
  sellerName?: string;
}

interface TrendKeyword {
  keyword: string;
  products: Product[];
}

interface CategoryTrend {
  internalCategory: string;
  mlCategoryId: string;
  trends: TrendKeyword[];
  fetchedAt: Date | string;
  isActiveCategory: boolean;
}

interface HistoryEntry {
  fetchedAt: Date | string;
  trends: TrendKeyword[];
}

function formatPrice(price: number, currencyId: string = "BRL") {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currencyId || "BRL" }).format(price);
}

// Simulador de Margem de Importação em tempo real para o Admin (Comparador Mercado Livre vs Loja Própria)
function ImportMarginCalculatorModal({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);

  const priceBrl = product.price;
  const usdRate = 5.65; // Cotação comercial estimada

  // Estimativa FOB inteligente de acordo com o valor final de mercado do produto:
  let fobRatio = 0.20;
  if (priceBrl >= 3000) {
    fobRatio = 0.40;
  } else if (priceBrl >= 800) {
    fobRatio = 0.30;
  }

  const fobBrl = priceBrl * fobRatio;
  const fobUsd = fobBrl / usdRate;

  // Alíquotas APTRADE: II (18%), PIS (2.1%), COFINS (9.65%), ICMS (18%), Frete/Desembaraço (~10%)
  const landedCostBrl = fobBrl * (1 + 0.18 + 0.021 + 0.0965 + 0.18 + 0.10);
  const mlCommissionBrl = priceBrl * 0.14;
  const salesTaxBrl = priceBrl * 0.08;

  // Canal 1: Mercado Livre (Comissão 14%)
  const netProfitMlBrl = priceBrl - landedCostBrl - mlCommissionBrl - salesTaxBrl;
  const netMarginMlPercent = priceBrl > 0 ? (netProfitMlBrl / priceBrl) * 100 : 0;

  // Canal 2: Loja Própria / Venda Direta (Sem Comissão ML 0%)
  const netProfitDirectBrl = priceBrl - landedCostBrl - salesTaxBrl;
  const netMarginDirectPercent = priceBrl > 0 ? (netProfitDirectBrl / priceBrl) * 100 : 0;

  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[10px] font-semibold text-[#DF9A00] hover:underline"
      >
        <Calculator size={10} />
        {open ? "Ocultar Análise de Margem" : "Simular Margem de Importação"}
      </button>

      {open && (
        <div className="mt-2 p-3 bg-amber-50/70 border border-amber-200/90 rounded-xl space-y-2.5 text-[11px] text-gray-800 animate-fade-in">
          <div className="flex items-center justify-between font-bold text-amber-900 border-b border-amber-200/60 pb-1.5">
            <span className="flex items-center gap-1">
              <ShieldCheck size={12} className="text-[#DF9A00]" /> Comparador de Canais de Venda
            </span>
            <span className="text-gray-500 text-[9.5px] font-medium">
              FOB: US$ {fobUsd.toFixed(2)} ({formatPrice(fobBrl)})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div>
              <span className="text-gray-500 block">Preço de Venda:</span>
              <span className="font-semibold text-gray-900">{formatPrice(priceBrl)}</span>
            </div>
            <div>
              <span className="text-gray-500 block">Custo Postado (Landed):</span>
              <span className="font-semibold text-gray-900">{formatPrice(landedCostBrl)}</span>
            </div>
          </div>

          {/* Comparativo de Canais */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {/* Canal 1: Mercado Livre */}
            <div className="p-2 bg-white/90 border border-amber-200 rounded-lg space-y-1">
              <span className="text-[9px] font-bold text-gray-700 block border-b border-gray-100 pb-0.5">
                🛒 Mercado Livre (-14%)
              </span>
              <div className="flex items-baseline justify-between text-[10px]">
                <span className="text-gray-500">Lucro:</span>
                <span className="font-bold text-amber-900">{formatPrice(netProfitMlBrl)}</span>
              </div>
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="text-gray-500">Margem:</span>
                <span className="font-bold text-amber-700 bg-amber-100 px-1 py-0.2 rounded text-[9px]">
                  {netMarginMlPercent.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Canal 2: Loja Própria / Venda Direta */}
            <div className="p-2 bg-emerald-50/80 border border-emerald-200 rounded-lg space-y-1">
              <span className="text-[9px] font-bold text-emerald-900 block border-b border-emerald-100 pb-0.5">
                🏪 Loja Própria (Sem ML)
              </span>
              <div className="flex items-baseline justify-between text-[10px]">
                <span className="text-gray-600">Lucro:</span>
                <span className="font-bold text-emerald-800">{formatPrice(netProfitDirectBrl)}</span>
              </div>
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="text-gray-600">Margem:</span>
                <span className="font-black text-white bg-emerald-600 px-1 py-0.2 rounded text-[9px] shadow-2xs">
                  🚀 {netMarginDirectPercent.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <p className="text-[8.5px] text-gray-500 leading-tight border-t border-amber-200/50 pt-1">
            *Considera II (18%), PIS/COFINS (11.75%), ICMS (18%), Imposto de Venda (8%) e Frete Internacional.
          </p>
        </div>
      )}
    </div>
  );
}


import { Smartphone, Headphones, Tv, Laptop, Wrench, Package, Crown, Truck, Sparkles } from "lucide-react";

function getCategoryIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("phone") || lower.includes("celular") || lower.includes("flip") || lower.includes("fold") || lower.includes("galaxy") || lower.includes("apple") || lower.includes("poco")) {
    return <Smartphone size={28} className="text-[#DF9A00]" />;
  }
  if (lower.includes("fone") || lower.includes("headset") || lower.includes("audio") || lower.includes("bluetooth")) {
    return <Headphones size={28} className="text-[#DF9A00]" />;
  }
  if (lower.includes("tv") || lower.includes("display") || lower.includes("monitor") || lower.includes("tela")) {
    return <Tv size={28} className="text-[#DF9A00]" />;
  }
  if (lower.includes("notebook") || lower.includes("pc") || lower.includes("laptop") || lower.includes("placa")) {
    return <Laptop size={28} className="text-[#DF9A00]" />;
  }
  if (lower.includes("ferramenta") || lower.includes("fonte") || lower.includes("adaptador") || lower.includes("cabo")) {
    return <Wrench size={28} className="text-[#DF9A00]" />;
  }
  return <Package size={28} className="text-[#DF9A00]" />;
}

function ProductCard({ product, rank }: { product: Product; rank?: number }) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanThumb = product.thumbnail ? product.thumbnail.replace(/^http:/, "https:") : "";

  return (
    <div className="flex flex-col bg-white border border-gray-200/90 rounded-2xl overflow-hidden hover:border-[#DF9A00] hover:shadow-lg transition-all duration-300 group/card relative">
      {/* Badges de Destaque */}
      <div className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between pointer-events-none">
        {rank !== undefined && rank < 3 ? (
          <span className="bg-gradient-to-r from-amber-500 to-amber-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-md flex items-center gap-1">
            <Crown size={10} className="fill-white" /> #{rank + 1} VENDIDO
          </span>
        ) : <span />}

        {product.freeShipping && (
          <span className="bg-emerald-600 text-white font-bold text-[8.5px] px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1">
            <Truck size={9} /> FRETE GRÁTIS
          </span>
        )}
      </div>

      {/* Container de Imagem Infalível */}
      <div className="h-32 bg-gradient-to-b from-amber-500/5 via-amber-50/20 to-white overflow-hidden relative flex items-center justify-center p-3 border-b border-gray-100">
        {!imgFailed && cleanThumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cleanThumb}
            alt={product.title}
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover/card:scale-108 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center space-y-1.5">
            <div className="p-2.5 bg-amber-100/70 rounded-full shadow-inner">
              {getCategoryIcon(product.title)}
            </div>
            <span className="text-[9px] font-bold text-amber-800/70 bg-amber-100/40 px-2 py-0.5 rounded-full">
              PRODUTO EM ALTA ML
            </span>
          </div>
        )}
      </div>

      {/* Detalhes do Produto */}
      <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
        <div>
          <h4 className="text-xs font-bold text-gray-900 line-clamp-2 leading-snug min-h-[32px] group-hover/card:text-[#DF9A00] transition-colors">
            {product.title}
          </h4>

          <div className="flex items-baseline justify-between mt-2 pt-2 border-t border-gray-100">
            <div>
              <span className="text-sm font-black text-[#DF9A00]">{formatPrice(product.price, product.currencyId)}</span>
              {product.installmentsText && (
                <p className="text-[9px] text-gray-400 font-medium leading-none mt-0.5">{product.installmentsText}</p>
              )}
            </div>

            <a
              href={product.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-[#DF9A00] p-1 transition-colors"
              title="Ver no Mercado Livre"
            >
              <ExternalLink size={12} />
            </a>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[9px] text-gray-500">
            {product.soldQuantity != null ? (
              <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
                📈 +{product.soldQuantity} vendas
              </span>
            ) : (
              <span className="text-gray-400">Vendas não informadas</span>
            )}
            <span className="truncate max-w-[85px] font-medium text-gray-400" title={product.sellerName}>
              {product.sellerName || "Loja Oficial"}
            </span>
          </div>
        </div>

        <ImportMarginCalculatorModal product={product} />
      </div>
    </div>
  );
}


function CategoryStatsSummary({ trends }: { trends: TrendKeyword[] }) {
  const allProducts = trends.flatMap((t) => t.products);
  if (allProducts.length === 0) return null;

  const avgPrice = allProducts.reduce((acc, p) => acc + p.price, 0) / allProducts.length;
  const withSales = allProducts.filter((p) => p.soldQuantity != null);
  const totalSales = withSales.reduce((acc, p) => acc + (p.soldQuantity ?? 0), 0);
  const freeShippingCount = allProducts.filter((p) => p.freeShipping).length;
  const freeShippingPct = Math.round((freeShippingCount / allProducts.length) * 100);

  return (
    <div className="bg-gradient-to-r from-amber-50/70 via-amber-50/30 to-white py-2 px-3 rounded-lg border border-amber-200/50 mb-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
      <div>
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Preço Médio</span>
        <span className="text-xs font-black text-gray-900">{formatPrice(avgPrice)}</span>
      </div>
      <div>
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Vendas Totais</span>
        <span className="text-xs font-black text-emerald-600">{withSales.length ? `+${totalSales} un.` : "—"}</span>
      </div>
      <div>
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Frete Grátis</span>
        <span className="text-xs font-black text-amber-700">{freeShippingPct}%</span>
      </div>
      <div>
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Anúncios</span>
        <span className="text-xs font-black text-indigo-600">{allProducts.length}</span>
      </div>
    </div>
  );
}

function KeywordBlock({ trend }: { trend: TrendKeyword }) {
  return (
    <div className="bg-gray-50/50 p-3 rounded-lg border border-gray-100 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold text-gray-800 flex items-center gap-1.5">
          <Flame size={12} className="text-[#DF9A00]" />
          <span>Termo em Alta: &quot;{trend.keyword}&quot;</span>
        </p>
        <span className="text-[9px] font-bold text-amber-800 bg-amber-100/70 px-1.5 py-0.2 rounded-md">
          {trend.products.length} Anúncios Líderes
        </span>
      </div>
      {trend.products.length === 0 ? (
        <p className="text-[9px] text-gray-400">Nenhum produto retornado para este termo.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {trend.products.map((p, idx) => (
            <ProductCard key={p.id} product={p} rank={idx} />
          ))}
        </div>
      )}
    </div>
  );
}

// Componente de Paginação de Termos por Categoria (exibe 3 termos por vez)
function PaginatedKeywords({ trends }: { trends: TrendKeyword[] }) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;
  const totalPages = Math.ceil(trends.length / itemsPerPage);

  const paginatedTrends = trends.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="space-y-3">
      <div className="space-y-2.5">
        {paginatedTrends.map((trend) => (
          <KeywordBlock key={trend.keyword} trend={trend} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
          <span className="text-[10px] text-gray-400 font-medium">
            Exibindo termos {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, trends.length)} de {trends.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2 py-1 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 rounded text-[10px] font-bold transition-all"
            >
              &larr; Anterior
            </button>
            <span className="text-[10px] font-bold text-gray-600 px-1.5">
              Pág. {currentPage} de {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-2 py-1 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 rounded text-[10px] font-bold transition-all"
            >
              Próxima &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { getActionError } from "@/lib/safe-action-client";

export function AdminMercadoClient({ trends }: { trends: CategoryTrend[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [history, setHistory] = useState<Record<string, HistoryEntry[]>>({});
  const [loadingHistory, setLoadingHistory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterActiveOnly, setFilterActiveOnly] = useState(false);
  const [isCollecting, setIsCollecting] = useState(false);

  // Paginação Principal de Categorias (2 categorias por página)
  const [categoryPage, setCategoryPage] = useState(1);
  const categoriesPerPage = 2;

  async function handleManualCollection() {
    setIsCollecting(true);
    toast.info("Iniciando coleta manual de tendências do Mercado Livre...");

    const res = await triggerMarketTrendCollection();
    setIsCollecting(false);

    const error = getActionError(res);
    if (error) {
      toast.error(`Falha na coleta: ${error}`);
      return;
    }

    if (res?.data?.success) {
      const collectedCount = (res.data as { success: boolean; collected?: number }).collected ?? 0;
      toast.success(`Coleta concluída! ${collectedCount} categorias atualizadas com sucesso.`);
      window.location.reload();
    }
  }

  async function toggleHistory(mlCategoryId: string) {
    if (expanded === mlCategoryId) {
      setExpanded(null);
      return;
    }
    setExpanded(mlCategoryId);
    if (!history[mlCategoryId]) {
      setLoadingHistory(mlCategoryId);
      const res = await getCategoryTrendHistory(mlCategoryId);
      setLoadingHistory(null);
      if (res?.data) {
        setHistory((prev) => ({ ...prev, [mlCategoryId]: res.data! }));
      }
    }
  }

  const filteredTrends = trends.filter((t) => {
    if (filterActiveOnly && !t.isActiveCategory) return false;
    if (!searchQuery.trim()) return true;

    const q = searchQuery.toLowerCase();
    const matchCategory = t.internalCategory.toLowerCase().includes(q) || t.mlCategoryId.toLowerCase().includes(q);
    const matchKeyword = t.trends.some((k) => k.keyword.toLowerCase().includes(q));

    return matchCategory || matchKeyword;
  });

  const totalCategoryPages = Math.ceil(filteredTrends.length / categoriesPerPage);
  const paginatedCategoryTrends = filteredTrends.slice((categoryPage - 1) * categoriesPerPage, categoryPage * categoriesPerPage);

  const activeCategoriesCount = trends.filter((t) => t.isActiveCategory).length;
  const topTermGlobal = trends[0]?.trends[0]?.keyword ?? "N/A";

  return (
    <div className="space-y-4">
      {/* Executive KPI Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Categorias Mapeadas</p>
            <p className="text-xl font-black text-gray-900 mt-0.5">{trends.length}</p>
          </div>
          <div className="p-2.5 bg-amber-50 rounded-lg text-[#DF9A00]">
            <Layers size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Categorias Ativas</p>
            <p className="text-xl font-black text-amber-600 mt-0.5">{activeCategoriesCount}</p>
          </div>
          <div className="p-2.5 bg-amber-50 rounded-lg text-[#DF9A00]">
            <Flame size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Termo #1 em Alta</p>
            <p className="text-xs font-bold text-gray-900 mt-0.5 truncate max-w-[130px]">{topTermGlobal}</p>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-600">
            <TrendingUp size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Atualização Diária</span>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          </div>
          <button
            onClick={handleManualCollection}
            disabled={isCollecting}
            className="mt-1.5 flex items-center justify-center gap-1.5 text-xs font-bold bg-[#DF9A00] text-white py-1 px-2.5 rounded-lg hover:brightness-95 transition-all disabled:opacity-50 shadow-2xs"
          >
            <RefreshCw size={12} className={isCollecting ? "animate-spin" : ""} />
            {isCollecting ? "Atualizando..." : "Atualizar Agora"}
          </button>
        </div>
      </div>

      {/* Filter and Action Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por categoria ou termo..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCategoryPage(1); }}
            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#DF9A00] transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={() => { setFilterActiveOnly(!filterActiveOnly); setCategoryPage(1); }}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${
              filterActiveOnly
                ? "bg-[#DF9A00] text-white border-[#DF9A00]"
                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
            }`}
          >
            🔥 Somente Projetos Ativos ({activeCategoriesCount})
          </button>

          <Link
            href="/admin/configuracoes"
            className="text-xs font-bold text-gray-600 hover:text-[#DF9A00] flex items-center gap-1 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg transition-colors"
          >
            <span>Gerenciar Mapeamentos</span>
            <ArrowUpRight size={12} />
          </Link>
        </div>
      </div>

      {/* Trends List with Compact Cards */}
      {filteredTrends.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center shadow-2xs">
          <TrendingUp size={24} className="mx-auto text-gray-300 mb-2" />
          <p className="text-gray-500 font-medium text-xs">Nenhuma tendência encontrada para estes filtros.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedCategoryTrends.map((t) => (
            <div key={t.mlCategoryId} className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs">
              <div className="flex items-start justify-between mb-3 border-b border-gray-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-base text-gray-900 flex items-center gap-2">
                    {t.internalCategory}
                    <span className="text-[10px] font-normal text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md font-mono">
                      ML ID: {t.mlCategoryId}
                    </span>
                  </h3>
                  <p className="text-[9.5px] text-gray-400 mt-0.5 flex items-center gap-1">
                    <Clock size={10} /> Coleta em {new Date(t.fetchedAt).toLocaleString("pt-BR")}
                  </p>
                </div>
                {t.isActiveCategory && (
                  <span className="flex items-center gap-1 px-2 py-0.5 text-[9px] font-black rounded-full border border-[#DF9A00]/30 bg-[#DF9A00]/10 text-[#DF9A00] uppercase tracking-wider shrink-0">
                    <Flame size={10} /> Projeto Ativo
                  </span>
                )}
              </div>

              <CategoryStatsSummary trends={t.trends} />

              <PaginatedKeywords trends={t.trends} />

              <div className="pt-2 mt-2 border-t border-gray-100 flex items-center justify-between">
                <button
                  onClick={() => toggleHistory(t.mlCategoryId)}
                  className="flex items-center gap-1 text-xs font-bold text-[#DF9A00] hover:brightness-90 transition-colors"
                >
                  <span>Histórico de snapshots</span>
                  <ChevronDown size={12} className={`transition-transform ${expanded === t.mlCategoryId ? "rotate-180" : ""}`} />
                </button>
              </div>

              {expanded === t.mlCategoryId && (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
                  {loadingHistory === t.mlCategoryId ? (
                    <p className="text-xs text-gray-400">Carregando histórico...</p>
                  ) : (history[t.mlCategoryId]?.length ?? 0) === 0 ? (
                    <p className="text-xs text-gray-400">Sem histórico anterior disponível.</p>
                  ) : (
                    history[t.mlCategoryId].map((h, idx) => (
                      <div key={idx} className="bg-gray-50/70 p-3 rounded-lg border border-gray-100">
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Clock size={10} /> Snapshot {new Date(h.fetchedAt).toLocaleString("pt-BR")}
                        </p>
                        <PaginatedKeywords trends={h.trends} />
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Paginação de Categorias Principais */}
          {totalCategoryPages > 1 && (
            <div className="bg-white rounded-xl border border-gray-200 p-3 flex items-center justify-between text-xs shadow-2xs">
              <span className="text-[10px] text-gray-500 font-bold">
                Página {categoryPage} de {totalCategoryPages} (Total: {filteredTrends.length} categorias)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCategoryPage((p) => Math.max(1, p - 1))}
                  disabled={categoryPage === 1}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 rounded-lg text-xs font-bold transition-all"
                >
                  &larr; Anterior
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalCategoryPages }, (_, i) => i + 1).map((pg) => (
                    <button
                      key={pg}
                      onClick={() => setCategoryPage(pg)}
                      className={`w-7 h-7 rounded-lg text-xs font-black transition-all ${
                        categoryPage === pg
                          ? "bg-[#DF9A00] text-white shadow-xs"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {pg}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCategoryPage((p) => Math.min(totalCategoryPages, p + 1))}
                  disabled={categoryPage === totalCategoryPages}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 rounded-lg text-xs font-bold transition-all"
                >
                  Próxima &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
