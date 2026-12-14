"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Package, Plus, Pencil, Trash2, Loader2, X, Save } from "lucide-react";
import { getProjectSalesOverview, saveProjectProduct, deleteProjectProduct } from "@/lib/actions-products";
import { getActionError } from "@/lib/safe-action-client";
import { formatBRL } from "@/lib/calculations";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";

type Overview = Extract<Awaited<ReturnType<typeof getProjectSalesOverview>>, { data: unknown }>["data"];
type Row = Overview["products"][number];

const inputClass = "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500";
const empty = { id: "", name: "", sku: "", quantityImported: 0, unitCost: 0, suggestedPrice: 0 };

/** Produtos (modelos/variações) do projeto: base do estoque e das vendas que o tomador registra. */
export function ProjectProductsPanel({ projectId }: { projectId: string }) {
  const [data, setData] = useState<Overview | null>(null);
  const [editing, setEditing] = useState<typeof empty | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await getProjectSalesOverview(projectId);
    if ("data" in res && res.data) setData(res.data);
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!editing) return;
    setSaving(true);
    const res = await saveProjectProduct({
      projectId,
      id: editing.id || undefined,
      name: editing.name,
      sku: editing.sku || undefined,
      quantityImported: editing.quantityImported,
      unitCost: editing.unitCost || undefined,
      suggestedPrice: editing.suggestedPrice || undefined,
    });
    setSaving(false);
    const err = getActionError(res);
    if (err) return toast.error(err);
    toast.success("Produto salvo.");
    setEditing(null);
    load();
  }

  async function remove(p: Row) {
    if (!window.confirm(`Excluir o produto "${p.name}"?`)) return;
    const res = await deleteProjectProduct({ id: p.id });
    const err = getActionError(res);
    if (err) return toast.error(err);
    toast.success("Produto excluído.");
    load();
  }

  const products = data?.products.filter((p) => p.id) ?? [];

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Package size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Produtos e estoque</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Modelos/variações importados. O tomador registra as vendas contra estes produtos; o estoque é calculado automaticamente.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ ...empty })}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
        >
          <Plus size={14} /> Adicionar produto
        </button>
      </div>

      {editing && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-800">{editing.id ? "Editar produto" : "Novo produto"}</p>
            <button onClick={() => setEditing(null)} className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer" aria-label="Fechar"><X size={15} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Produto / modelo *</label>
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Ex.: Moto elétrica X 2000W azul" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Código / SKU</label>
              <input value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Qtd. importada *</label>
              <input type="number" min={0} value={editing.quantityImported} onChange={(e) => setEditing({ ...editing, quantityImported: parseInt(e.target.value) || 0 })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Custo unitário (nacionalizado)</label>
              <CurrencyInput value={editing.unitCost} onChange={(v) => setEditing({ ...editing, unitCost: v })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Preço de venda sugerido</label>
              <CurrencyInput value={editing.suggestedPrice} onChange={(v) => setEditing({ ...editing, suggestedPrice: v })} className={inputClass} />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-gray-500">O custo unitário é usado no lucro de cada venda do tomador (quando a venda não está ligada a um lote).</p>
          <div className="mt-3 flex justify-end">
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-black disabled:opacity-50 cursor-pointer">
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Salvar
            </button>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <p className="text-sm text-gray-400">Nenhum produto cadastrado. Adicione os modelos importados para o tomador registrar as vendas.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th className="py-2 px-2">Produto</th>
                <th className="py-2 px-2 text-right">Importado</th>
                <th className="py-2 px-2 text-right">Vendido</th>
                <th className="py-2 px-2 text-right">Estoque</th>
                <th className="py-2 px-2 text-right">Custo un.</th>
                <th className="py-2 px-2 text-right">Faturamento</th>
                <th className="py-2 px-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 px-2">
                    <p className="font-medium text-gray-800">{p.name}</p>
                    {p.sku && <p className="text-[11px] text-gray-400">{p.sku}</p>}
                  </td>
                  <td className="py-2 px-2 text-right">{p.quantityImported}</td>
                  <td className="py-2 px-2 text-right">{p.sold}</td>
                  <td className={`py-2 px-2 text-right font-semibold ${p.stock <= 0 ? "text-red-600" : "text-gray-800"}`}>{p.stock}</td>
                  <td className="py-2 px-2 text-right">{p.unitCost ? formatBRL(p.unitCost) : "—"}</td>
                  <td className="py-2 px-2 text-right text-emerald-700 font-semibold">{formatBRL(p.revenue)}</td>
                  <td className="py-2 px-2 text-right whitespace-nowrap">
                    <button
                      onClick={() => setEditing({ id: p.id, name: p.name, sku: p.sku ?? "", quantityImported: p.quantityImported, unitCost: p.unitCost ?? 0, suggestedPrice: p.suggestedPrice ?? 0 })}
                      className="p-1.5 text-gray-400 hover:text-gray-800 cursor-pointer" aria-label="Editar"
                    ><Pencil size={14} /></button>
                    <button onClick={() => remove(p)} className="p-1.5 text-gray-400 hover:text-red-600 cursor-pointer" aria-label="Excluir"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.channels.length > 0 && (
        <div className="mt-5 border-t border-gray-100 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Vendas por canal</p>
          <div className="flex flex-wrap gap-2">
            {data.channels.map((c) => (
              <span key={c.channel} className="rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-700">
                {c.label}: <strong>{c.quantity} un.</strong> · {formatBRL(c.revenue)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
