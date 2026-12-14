"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Loader2, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import { searchNcm, lookupNcm, type NcmResult } from "@/lib/actions-lookup";

/** 84137010 → 8413.70.10 (enquanto digita) */
export function maskNcm(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}.${d.slice(4)}`;
  return `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
}

/**
 * Campo de NCM: sugere códigos a partir do nome do produto (pré-preenchido),
 * permite buscar por palavra/código e aceita digitação manual com conferência
 * na tabela oficial.
 */
export function NcmField({
  value,
  onChange,
  productName,
  inputClass,
  labelClass,
}: {
  value: string;
  onChange: (code: string, description?: string) => void;
  productName: string;
  inputClass: string;
  labelClass: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NcmResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [official, setOfficial] = useState<{ ok: boolean; text: string } | null>(null);
  const autoRan = useRef("");

  async function runSearch(term: string) {
    if (term.trim().length < 2) return;
    setSearching(true);
    setSearchError("");
    const res = await searchNcm(term, `${term} ${productName}`);
    setSearching(false);
    if (res.error) setSearchError(res.error);
    setResults(res.data ?? []);
  }

  // Pré-preenchimento: sugere NCMs a partir do nome do produto (primeira palavra relevante)
  useEffect(() => {
    const term = productName
      .split(/\s+/)
      .find((w) => w.length >= 4 && !/^(importa|produto|lote|kit|novo|nova)/i.test(w));
    if (!term || autoRan.current === term || value) return;
    autoRan.current = term;
    setQuery(term);
    runSearch(term);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productName]);

  // Confere o código digitado na tabela oficial
  useEffect(() => {
    if (!/^\d{4}\.\d{2}\.\d{2}$/.test(value)) {
      setOfficial(null);
      return;
    }
    let alive = true;
    lookupNcm(value).then((res) => {
      if (!alive) return;
      if (res.data) setOfficial({ ok: true, text: res.data.description });
      else setOfficial({ ok: false, text: res.error || "NCM não confirmado." });
    });
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    <div className="space-y-2">
      <label className={labelClass}>NCM *</label>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(maskNcm(e.target.value))}
        placeholder="0000.00.00"
        className={`${inputClass} font-mono tracking-wide`}
      />
      {official && (
        <p className={`flex items-start gap-1.5 text-xs ${official.ok ? "text-emerald-700" : "text-amber-700"}`}>
          {official.ok ? <CheckCircle2 size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
          <span>{official.text}</span>
        </p>
      )}

      <div className="rounded-lg border border-gray-200 bg-gray-50/60 p-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  runSearch(query);
                }
              }}
              placeholder="Buscar NCM por palavra (ex.: bomba) ou código"
              className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={() => runSearch(query)}
            disabled={searching || query.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-900 disabled:opacity-40 cursor-pointer"
          >
            {searching ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
            Buscar
          </button>
        </div>

        {searchError && <p className="mt-2 text-xs text-amber-700">{searchError}</p>}

        {results.length > 0 && (
          <>
            <p className="mt-3 mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              <Sparkles size={11} /> Sugestões — clique para usar
            </p>
            <ul className="max-h-52 overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
              {results.map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    onClick={() => onChange(r.code, r.description)}
                    className={`flex w-full items-start gap-3 px-3 py-2 text-left text-xs hover:bg-emerald-50 cursor-pointer ${value === r.code ? "bg-emerald-50" : ""}`}
                  >
                    <span className="font-mono font-semibold text-gray-900 shrink-0">{r.code}</span>
                    <span className="text-gray-600">{r.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {!searching && results.length === 0 && !searchError && query.trim().length >= 2 && (
          <p className="mt-2 text-xs text-gray-500">Nenhuma sugestão. Tente outra palavra ou digite o código acima.</p>
        )}
      </div>
    </div>
  );
}
