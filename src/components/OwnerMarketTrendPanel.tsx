"use client";

import { TrendingUp, Clock, ExternalLink, Lightbulb, Flame, Award, Smartphone, Headphones, Tv, Laptop, Wrench, Package, Crown } from "lucide-react";
import { useState } from "react";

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

interface OwnerMarketTrendPanelProps {
  trend: {
    internalCategory: string;
    trends: TrendKeyword[];
    fetchedAt: Date | string;
  } | null;
}

function formatPrice(price: number, currencyId: string = "BRL") {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currencyId || "BRL" }).format(price);
}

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

function OwnerProductCard({ p, idx }: { p: Product; idx: number }) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanThumb = p.thumbnail ? p.thumbnail.replace(/^http:/, "https:") : "";

  return (
    <a
      key={p.id}
      href={p.permalink}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col bg-black/20 border border-white/[0.06] rounded-2xl overflow-hidden hover:border-[#F5C400]/40 hover:shadow-lg transition-all group/card relative"
    >
      {idx < 2 && (
        <span className="absolute top-1.5 left-1.5 z-10 bg-[#F5C400] text-black font-black text-[8px] px-2 py-0.5 rounded-full shadow flex items-center gap-1">
          <Crown size={8} className="fill-black" /> TOP #{idx + 1}
        </span>
      )}
      <div className="h-24 bg-white/[0.02] overflow-hidden flex items-center justify-center p-2 border-b border-white/[0.04]">
        {!imgFailed && cleanThumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cleanThumb}
            alt={p.title}
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover/card:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center space-y-1">
            <div className="p-1.5 bg-white/5 rounded-full">
              {getCategoryIcon(p.title)}
            </div>
          </div>
        )}
      </div>

      <div className="p-2.5 space-y-1">
        <p className="text-[10px] text-slate-300 line-clamp-2 leading-snug min-h-[26px]">{p.title}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#F5C400]">{formatPrice(p.price, p.currencyId)}</span>
          {p.soldQuantity != null && (
            <span className="text-[8px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
              +{p.soldQuantity} vend.
            </span>
          )}
        </div>
      </div>
    </a>
  );
}

// Visao operacional do tomador: o que esta em alta na propria categoria do projeto,
// com produtos mais vendidos, para apoiar a decisao do mix do proximo lote de importacao.
export function OwnerMarketTrendPanel({ trend }: OwnerMarketTrendPanelProps) {
  if (!trend) return null;

  return (
    <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-[#F5C400]" />
          <h2 className="text-base font-bold text-white">Radar de Mercado — {trend.internalCategory}</h2>
        </div>
        <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
          <Lightbulb size={11} /> Guia de Mix de Importação
        </span>
      </div>

      <p className="text-xs text-slate-300 leading-relaxed">
        Produtos campeões de venda no Mercado Livre na categoria do seu projeto. Use estes dados para planejar a composição do próximo lote rotativo de compra.
      </p>

      <div className="space-y-4">
        {trend.trends.map((tk) => (
          <div key={tk.keyword} className="bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.04]">
            <p className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
              <Flame size={12} className="text-[#F5C400]" />
              <span>{tk.keyword}</span>
            </p>
            {tk.products.length === 0 ? (
              <p className="text-[10px] text-slate-500">Nenhum produto encontrado para este termo.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {tk.products.map((p, idx) => (
                  <OwnerProductCard key={p.id} p={p} idx={idx} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="text-[10px] text-slate-500 flex items-center gap-1">
        <Clock size={10} /> Atualizado em {new Date(trend.fetchedAt).toLocaleString("pt-BR")}
      </p>
    </div>
  );
}


