"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PieChart, Save, Loader2 } from "lucide-react";
import { updateProjectSplit } from "@/lib/actions-project-create";
import { getActionError } from "@/lib/safe-action-client";
import { PercentInput } from "@/components/inputs/PercentInput";

/** Divisão do lucro líquido do projeto: Aptrade primeiro, o restante entre investidor e tomador. */
export function ProfitSplitPanel({
  projectId,
  initialAptradePct,
  initialInvestorPct,
}: {
  projectId: string;
  initialAptradePct: number;
  initialInvestorPct: number;
}) {
  const [aptrade, setAptrade] = useState(initialAptradePct);
  const [investor, setInvestor] = useState(initialInvestorPct);
  const [saving, setSaving] = useState(false);

  // Exemplo com R$ 100.000 de lucro líquido
  const base = 100000;
  const aptradeValue = base * aptrade;
  const investorValue = (base - aptradeValue) * investor;
  const ownerValue = base - aptradeValue - investorValue;
  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  async function save() {
    setSaving(true);
    const res = await updateProjectSplit({ projectId, aptradeSharePct: aptrade, profitSplitPct: investor });
    setSaving(false);
    const err = getActionError(res);
    if (err) return toast.error(err);
    toast.success("Divisão do lucro atualizada. Vale para os próximos lançamentos de venda.");
  }

  const input = "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500";

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
          <PieChart size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">Divisão do lucro</h2>
          <p className="text-xs text-gray-500 mt-0.5">Do lucro líquido de cada ciclo, primeiro sai a parte da Aptrade; o restante é dividido entre investidor e tomador.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Participação da Aptrade</label>
          <PercentInput scale="fraction" value={aptrade} onChange={setAptrade} className={input} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Parte do investidor (do que sobra)</label>
          <PercentInput scale="fraction" value={investor} onChange={setInvestor} className={input} />
        </div>
        <button onClick={save} disabled={saving} className="inline-flex items-center justify-center gap-1.5 h-[38px] px-4 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-black disabled:opacity-50 cursor-pointer">
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Salvar divisão
        </button>
      </div>
      <p className="mt-3 text-xs text-gray-500">
        Exemplo com {fmt(base)} de lucro: Aptrade <strong>{fmt(aptradeValue)}</strong> · Investidor <strong>{fmt(investorValue)}</strong> · Tomador <strong>{fmt(ownerValue)}</strong>
      </p>
    </section>
  );
}
