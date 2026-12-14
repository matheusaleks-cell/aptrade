"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatBRL } from "@/lib/calculations";

/**
 * Projeção de investimento x retorno por ciclo.
 * Lucro líquido do ciclo = capital x margem; sai a Aptrade; o restante divide investidor/tomador.
 */
export function ReturnChart({
  capital,
  investorCapital,
  marginPct,
  aptradePct,
  investorPct,
  cycles,
  modality,
  fixedRateMonthly,
  months,
  reinvest,
}: {
  capital: number;
  investorCapital: number;
  marginPct: number;
  aptradePct: number;
  investorPct: number;
  cycles: number;
  modality: "PROFIT_SHARE" | "FIXED";
  fixedRateMonthly: number;
  months: number;
  reinvest: boolean;
}) {
  if (capital <= 0) return null;
  const share = investorCapital > 0 ? Math.min(1, investorCapital / capital) : 1;
  const invested = investorCapital > 0 ? investorCapital : capital;

  let base = capital;
  let accInvestor = 0, accAptrade = 0, accOwner = 0;
  const data = Array.from({ length: Math.max(1, cycles) }, (_, i) => {
    let profit: number, inv: number, apt: number, own: number;
    if (modality === "FIXED") {
      inv = base * share * fixedRateMonthly * months;
      profit = base * marginPct;
      apt = Math.max(0, profit) * aptradePct;
      own = profit - apt - inv;
    } else {
      profit = base * marginPct;
      apt = profit > 0 ? profit * aptradePct : 0;
      const rest = profit - apt;
      const invAll = rest * investorPct;
      inv = invAll * share;
      own = rest - invAll;
    }
    accInvestor += inv; accAptrade += apt; accOwner += own;
    if (reinvest) base += inv;
    return {
      ciclo: `Ciclo ${i + 1}`,
      Investido: Math.round(invested),
      "Retorno do investidor": Math.round(accInvestor),
      Aptrade: Math.round(accAptrade),
      Tomador: Math.round(accOwner),
    };
  });
  const last = data[data.length - 1];
  const roi = invested > 0 ? (last["Retorno do investidor"] / invested) * 100 : 0;

  return (
    <div className="rounded-xl border border-gray-200 p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Investimento x retorno (projeção)</h3>
          <p className="text-xs text-gray-500">Valores acumulados ao fim de cada ciclo, com margem líquida de {Math.round(marginPct * 100)}% por ciclo.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ["Investido", formatBRL(invested), "text-gray-900"],
          ["Retorno do investidor", formatBRL(last["Retorno do investidor"]), "text-emerald-700"],
          ["Rentabilidade total", `${roi.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`, "text-emerald-700"],
          ["Aptrade / Tomador", `${formatBRL(last.Aptrade)} / ${formatBRL(last.Tomador)}`, "text-gray-700"],
        ].map(([k, v, c]) => (
          <div key={k} className="rounded-lg bg-gray-50 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{k}</p>
            <p className={`text-sm font-bold mt-0.5 ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 10, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f3" />
            <XAxis dataKey="ciclo" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
            <Tooltip formatter={(v) => formatBRL(Number(v))} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Investido" fill="#94a3b8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Retorno do investidor" fill="#059669" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Aptrade" fill="#F5C400" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Tomador" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
