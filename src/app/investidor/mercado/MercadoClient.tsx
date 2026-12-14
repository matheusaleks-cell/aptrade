"use client";

import { useState } from "react";
import { getCategoryTrendHistory } from "@/lib/actions-market-trends";
import { TrendingUp, ChevronDown, Flame, Clock, ExternalLink, Search, ShieldCheck, Zap } from "lucide-react";
import { toast } from "sonner";

interface Product {
  id: string;
  title: string;
  price: number;
  currencyId: string;
  thumbnail: string;
  permalink: string;
  soldQuantity?: number;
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

import { Smartphone, Headphones, Tv, Laptop, Wrench, Package, Crown, Truck } from "lucide-react";

function getCategoryIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("phone") || lower.includes("celular") || lower.includes("flip") || lower.includes("fold") || lower.includes("galaxy") || lower.includes("apple") || lower.includes("poco")) {
    return <Smartphone size={24} className="text-[#F5C400]" />;
  }
  if (lower.includes("fone") || lower.includes("headset") || lower.includes("audio") || lower.includes("bluetooth")) {
    return <Headphones size={24} className="text-[#F5C400]" />;
  }
  if (lower.includes("tv") || lower.includes("display") || lower.includes("monitor") || lower.includes("tela")) {
    return <Tv size={24} className="text-[#F5C400]" />;
  }
  if (lower.includes("notebook") || lower.includes("pc") || lower.includes("laptop") || lower.includes("placa")) {
    return <Laptop size={24} className="text-[#F5C400]" />;
  }
  if (lower.includes("ferramenta") || lower.includes("fonte") || lower.includes("adaptador") || lower.includes("cabo")) {
    return <Wrench size={24} className="text-[#F5C400]" />;
  }
  return <Package size={24} className="text-[#F5C400]" />;
}

function ProductCard({ product, rank }: { product: Product; rank?: number }) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanThumb = product.thumbnail ? product.thumbnail.replace(/^http:/, "https:") : "";

  return (
    <a
      href={product.permalink}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col bg-black/40 border border-white/[0.08] rounded-2xl overflow-hidden hover:border-[#F5C400]/60 hover:shadow-lg transition-all duration-300 group/card relative"
    >
      {rank !== undefined && rank < 3 && (
        <span className="absolute top-2 left-2 z-10 bg-gradient-to-r from-[#F5C400] to-amber-500 text-black font-black text-[8.5px] px-2 py-0.5 rounded-full shadow-md flex items-center gap-1">
          <Crown size={9} className="fill-black" /> #{rank + 1} VENDIDO
        </span>
      )}

      <div className="h-28 bg-white/[0.02] border-b border-white/[0.04] overflow-hidden relative flex items-center justify-center p-2">
        {!imgFailed && cleanThumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cleanThumb}
            alt={product.title}
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover/card:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center space-y-1">
            <div className="p-2 bg-white/5 rounded-full">
              {getCategoryIcon(product.title)}
            </div>
            <span className="text-[8.5px] font-bold text-amber-400/80 bg-[#F5C400]/10 px-2 py-0.2 rounded-full">
              EM ALTA ML
            </span>
          </div>
        )}
      </div>

      <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
        <p className="text-[10.5px] font-semibold text-slate-200 line-clamp-2 leading-snug min-h-[28px] group-hover/card:text-[#F5C400] transition-colors">
          {product.title}
        </p>

        <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.04]">
          <span className="text-xs font-black text-[#F5C400]">{formatPrice(product.price, product.currencyId)}</span>
          {product.soldQuantity != null && (
            <span className="text-[8.5px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.2 rounded-full">
              +{product.soldQuantity} vend.
            </span>
          )}
        </div>
      </div>
    </a>
  );
}


function KeywordBlock({ trend }: { trend: TrendKeyword }) {
  return (
    <div className="bg-black/30 p-3 rounded-xl border border-white/[0.04] space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
          <Flame size={12} className="text-[#F5C400]" />
          <span>{trend.keyword}</span>
        </p>
        <span className="text-[9px] font-extrabold text-[#F5C400] bg-[#F5C400]/10 border border-[#F5C400]/20 px-2 py-0.2 rounded-full">
          {trend.products.length} Anúncios Líderes
        </span>
      </div>
      {trend.products.length === 0 ? (
        <p className="text-[9px] text-slate-500">Nenhum produto encontrado para este termo.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {trend.products.map((p, idx) => (
            <ProductCard key={p.id} product={p} rank={idx} />
          ))}
        </div>
      )}
    </div>
  );
}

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
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.04] text-xs">
          <span className="text-[9.5px] text-slate-400">
            Termos {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, trends.length)} de {trends.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300 rounded text-[9.5px] font-bold transition-all"
            >
              &larr; Anterior
            </button>
            <span className="text-[9.5px] font-bold text-slate-400 px-1">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-2 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300 rounded text-[9.5px] font-bold transition-all"
            >
              Próxima &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


export function MercadoClient({ trends }: { trends: CategoryTrend[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [history, setHistory] = useState<Record<string, HistoryEntry[]>>({});
  const [loading, setLoading] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  async function toggleHistory(mlCategoryId: string) {
    if (expanded === mlCategoryId) {
      setExpanded(null);
      return;
    }
    setExpanded(mlCategoryId);
    if (history[mlCategoryId]) return;

    setLoading(mlCategoryId);
    const res = await getCategoryTrendHistory(mlCategoryId);
    setLoading(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    setHistory((prev) => ({ ...prev, [mlCategoryId]: res.data ?? [] }));
  }

  const filteredTrends = trends.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return t.internalCategory.toLowerCase().includes(q) || t.trends.some((tk) => tk.keyword.toLowerCase().includes(q));
  });

  if (trends.length === 0) {
    return (
      <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-12 text-center shadow-2xl">
        <TrendingUp size={28} className="mx-auto text-slate-500 mb-4" />
        <p className="text-gray-500 dark:text-slate-400 font-medium">Nenhuma tendência coletada ainda.</p>
        <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">
          O radar é atualizado diariamente conforme o mercado movimenta as categorias ativas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search Header for Investors */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-[20px] bg-white dark:glass-card-fintech border border-gray-200 dark:border-white/[0.04]">
        <div className="relative w-full sm:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por categoria ou produto..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-2 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:border-[#F5C400] text-slate-200 placeholder-slate-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck size={14} className="text-[#F5C400]" />
          <span>Monitoramento diário de e-commerce e demanda real</span>
        </div>
      </div>

      {filteredTrends.map((t) => (
        <div
          key={t.mlCategoryId}
          className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl animate-fade-in-up"
        >
          <div className="flex items-start justify-between mb-5 border-b border-white/[0.04] pb-4">
            <div>
              <h3 className="font-extrabold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                {t.internalCategory}
              </h3>
              <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                <Clock size={10} /> Atualizado em {new Date(t.fetchedAt).toLocaleString("pt-BR")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 uppercase tracking-wider shrink-0">
                <Zap size={10} /> Alta Demanda de E-commerce
              </span>
              {t.isActiveCategory && (
                <span className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded-full border border-[#F5C400]/20 bg-[#F5C400]/10 text-[#F5C400] uppercase tracking-wider shrink-0">
                  <Flame size={10} /> Categoria APTRADE
                </span>
              )}
            </div>
          </div>

          <PaginatedKeywords trends={t.trends} />


          <button
            onClick={() => toggleHistory(t.mlCategoryId)}
            className="flex items-center gap-1.5 text-xs font-bold text-[#F5C400] hover:text-white transition-colors pt-2"
          >
            Histórico de pesquisas
            <ChevronDown size={14} className={`transition-transform ${expanded === t.mlCategoryId ? "rotate-180" : ""}`} />
          </button>

          {expanded === t.mlCategoryId && (
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-white/[0.04] space-y-5">
              {loading === t.mlCategoryId ? (
                <p className="text-xs text-slate-500">Carregando histórico...</p>
              ) : (history[t.mlCategoryId]?.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-500">Sem histórico anterior ainda.</p>
              ) : (
                history[t.mlCategoryId].map((h, idx) => (
                  <div key={idx} className="bg-black/20 p-4 rounded-xl border border-white/[0.04]">
                    <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <Clock size={10} /> {new Date(h.fetchedAt).toLocaleString("pt-BR")}
                    </p>
                    <div className="space-y-3">
                      {h.trends.map((trend) => (
                        <KeywordBlock key={trend.keyword} trend={trend} />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

