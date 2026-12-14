"use client";

import { SALES_CHANNELS } from "@/lib/sales-channels";
import { formatBRL, channelMix, type SalesChannelPlan, type SimulatorInputs } from "@/lib/calculations";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { PercentInput } from "@/components/inputs/PercentInput";

// Taxa típica sugerida quando o canal é ativado (o tomador ajusta)
const DEFAULT_FEE: Record<string, number> = { LOJA_FISICA: 0, MARKETPLACE: 0.16, SITE_REDES: 0.05, ATACADO: 0 };

/**
 * Plano de vendas do tomador: por quais canais o produto será vendido,
 * quanto das vendas sai por cada um, o preço e a taxa do canal.
 */
export function SalesChannelsEditor({
  inputs,
  onChange,
  unitCost,
  inputClass,
}: {
  inputs: SimulatorInputs;
  onChange: (channels: SalesChannelPlan[]) => void;
  /** Custo unitário final do produto (para mostrar a margem por canal) */
  unitCost: number;
  inputClass: string;
}) {
  const plan = inputs.salesChannels ?? [];
  const get = (key: string): SalesChannelPlan =>
    plan.find((c) => c.channel === key) ?? { channel: key, sharePct: 0, price: 0, feePct: DEFAULT_FEE[key] ?? 0 };
  const set = (key: string, patch: Partial<SalesChannelPlan>) => {
    const next = SALES_CHANNELS.map((c) => (c.key === key ? { ...get(c.key), ...patch } : get(c.key)));
    onChange(next.filter((c) => c.sharePct > 0 || c.price > 0));
  };
  const mix = channelMix(inputs);
  const shareOk = !mix.active || Math.abs(mix.totalShare - 1) < 0.001;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500">
            <tr>
              <th className="text-left px-3 py-2">Canal</th>
              <th className="text-left px-3 py-2 w-32">% das vendas</th>
              <th className="text-left px-3 py-2 w-44">Preço de venda (R$)</th>
              <th className="text-left px-3 py-2 w-32">Taxa do canal</th>
              <th className="text-right px-3 py-2">Líquido / un.</th>
              <th className="text-right px-3 py-2">Margem / un.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {SALES_CHANNELS.map((c) => {
              const row = get(c.key);
              const net = row.price * (1 - (row.feePct || 0));
              const margin = net - unitCost;
              const active = row.sharePct > 0;
              return (
                <tr key={c.key} className={active ? "" : "opacity-60"}>
                  <td className="px-3 py-2 font-medium text-gray-800">{c.label}</td>
                  <td className="px-3 py-2">
                    <PercentInput scale="fraction" value={row.sharePct} onChange={(v) => set(c.key, { sharePct: v })} className={inputClass} />
                  </td>
                  <td className="px-3 py-2">
                    <CurrencyInput value={row.price} onChange={(v) => set(c.key, { price: v })} className={inputClass} />
                  </td>
                  <td className="px-3 py-2">
                    <PercentInput scale="fraction" value={row.feePct} onChange={(v) => set(c.key, { feePct: v })} className={inputClass} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-700">{row.price ? formatBRL(net) : "—"}</td>
                  <td className={`px-3 py-2 text-right tabular-nums font-semibold ${margin >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                    {row.price ? formatBRL(margin) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {mix.active ? (
        <div className={`flex flex-wrap gap-x-6 gap-y-1 text-xs rounded-lg px-3 py-2 ${shareOk ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          <span>Preço médio de venda: <strong>{formatBRL(mix.avgPrice)}</strong></span>
          <span>Taxa média dos canais: <strong>{(mix.avgFeeRate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</strong></span>
          <span>Custo unitário: <strong>{formatBRL(unitCost)}</strong></span>
          {!shareOk && <span>As fatias somam {(mix.totalShare * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% — o ideal é 100%.</span>}
        </div>
      ) : (
        <p className="text-xs text-gray-500">Preencha a % das vendas e o preço de pelo menos um canal. Sem canais, vale o preço de venda único abaixo.</p>
      )}
    </div>
  );
}
