"use client";

import { Plus, Trash2 } from "lucide-react";
import { CUSTOMS_EXPENSE_GROUPS, formatBRL, type CustomsExpense } from "@/lib/calculations";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";

/** Despesas aduaneiras do processo, item a item, agrupadas como na planilha da Aptrade. */
export function CustomsExpensesEditor({
  items,
  onChange,
  inputClass,
}: {
  items: CustomsExpense[];
  onChange: (items: CustomsExpense[]) => void;
  inputClass: string;
}) {
  const update = (idx: number, patch: Partial<CustomsExpense>) => onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const remove = (idx: number) => onChange(items.filter((_, i) => i !== idx));
  const add = (group: string) => onChange([...items, { group, label: "", value: 0 }]);
  const total = items.reduce((s, i) => s + (i.value || 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {CUSTOMS_EXPENSE_GROUPS.map((group) => {
          const rows = items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.group === group);
          const subtotal = rows.reduce((s, r) => s + (r.it.value || 0), 0);
          return (
            <div key={group} className="rounded-lg border border-gray-200 p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-700">{group}</p>
                <span className="text-xs text-gray-500 tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              <div className="space-y-2">
                {rows.map(({ it, idx }) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      value={it.label}
                      onChange={(e) => update(idx, { label: e.target.value })}
                      placeholder="Descrição"
                      className={inputClass}
                    />
                    <div className="w-40 shrink-0">
                      <CurrencyInput value={it.value} onChange={(v) => update(idx, { value: v })} className={inputClass} />
                    </div>
                    <button type="button" onClick={() => remove(idx)} aria-label="Remover despesa" className="shrink-0 px-2 text-gray-400 hover:text-red-600 cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button type="button" onClick={() => add(group)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
                  <Plus size={12} /> Adicionar despesa
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-end text-sm font-semibold text-gray-900">
        Total das despesas aduaneiras: <span className="ml-2 tabular-nums">{formatBRL(total)}</span>
      </div>
    </div>
  );
}
