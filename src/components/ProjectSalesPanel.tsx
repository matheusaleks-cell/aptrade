"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ShoppingCart, Package, Store, Plus, Trash2, Loader2, X } from "lucide-react";
import { getProjectSalesOverview } from "@/lib/actions-products";
import { ownerRegisterSale, ownerDeleteSale } from "@/lib/actions-cycles";
import { SALES_CHANNELS } from "@/lib/sales-channels";
import { formatBRL } from "@/lib/calculations";

type Overview = Extract<Awaited<ReturnType<typeof getProjectSalesOverview>>, { data: unknown }>["data"];

const card = "p-5 sm:p-6 rounded-[24px] border border-white/[0.06] bg-white/[0.02] shadow-2xl";
const input =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F5C400]/50";

/**
 * Vendas e estoque do projeto (portais do tomador e do investidor, tema escuro).
 * Com canRegister, o tomador lança vendas e desfaz as próprias enquanto o ciclo está aberto.
 */
export function ProjectSalesPanel({ projectId, canRegister = false }: { projectId: string; canRegister?: boolean }) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ productId: "", quantity: "1", unitPrice: "", channel: "LOJA_FISICA", saleDate: today, buyerName: "" });

  const load = useCallback(async () => {
    const res = await getProjectSalesOverview(projectId);
    if ("data" in res && res.data) setData(res.data);
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const price = parseFloat(form.unitPrice.replace(/\./g, "").replace(",", "."));
    setSaving(true);
    const res = await ownerRegisterSale({
      projectId,
      productId: form.productId,
      quantity: parseInt(form.quantity, 10) || 0,
      unitPrice: isNaN(price) ? 0 : price,
      channel: form.channel as "LOJA_FISICA",
      saleDate: form.saleDate,
      buyerName: form.buyerName || undefined,
    });
    setSaving(false);
    if (res.error) return toast.error(res.error);
    toast.success("Venda registrada.");
    setForm((f) => ({ ...f, quantity: "1", buyerName: "" }));
    setFormOpen(false);
    load();
  }

  async function remove(id: string) {
    if (!window.confirm("Desfazer esta venda?")) return;
    setDeleting(id);
    const res = await ownerDeleteSale(id);
    setDeleting(null);
    if (res.error) return toast.error(res.error);
    toast.success("Venda desfeita.");
    load();
  }

  if (loading) {
    return <div className={`${card} text-sm text-slate-500`}>Carregando vendas...</div>;
  }
  if (!data) return null;

  const products = data.products.filter((p) => p.id);
  const selected = products.find((p) => p.id === form.productId);
  const maxChannel = Math.max(1, ...data.channels.map((c) => c.revenue));

  return (
    <div className="space-y-4">
      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Importado", value: `${data.totals.imported} un.` },
          { label: "Vendido", value: `${data.totals.sold} un.` },
          { label: "Em estoque", value: `${Math.max(0, data.totals.imported - data.totals.sold)} un.` },
          { label: "Faturamento", value: formatBRL(data.totals.revenue) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k.label}</p>
            <p className="mt-1 text-lg font-black text-white">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Registrar venda (tomador) */}
      {canRegister && (
        <div className={card}>
          {!formOpen ? (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              disabled={products.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C400] px-4 py-3 text-sm font-bold text-[#0B1020] hover:bg-[#E6B800] disabled:opacity-40 cursor-pointer"
            >
              <Plus size={16} /> Registrar venda
            </button>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Nova venda</h3>
                <button type="button" onClick={() => setFormOpen(false)} className="p-1.5 text-slate-400 hover:text-white cursor-pointer" aria-label="Fechar">
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Produto *</label>
                  <select
                    required
                    value={form.productId}
                    onChange={(e) => {
                      const p = products.find((x) => x.id === e.target.value);
                      setForm((f) => ({
                        ...f,
                        productId: e.target.value,
                        unitPrice: p?.suggestedPrice ? p.suggestedPrice.toFixed(2).replace(".", ",") : f.unitPrice,
                      }));
                    }}
                    className={input}
                  >
                    <option value="">Selecione</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                        {p.name} — {p.stock} em estoque
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Quantidade *</label>
                  <input type="number" min={1} max={selected?.stock} required value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} className={input} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Preço unitário (R$) *</label>
                  <input inputMode="decimal" required value={form.unitPrice} onChange={(e) => setForm((f) => ({ ...f, unitPrice: e.target.value }))} placeholder="0,00" className={input} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Canal de venda *</label>
                  <select value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))} className={input}>
                    {SALES_CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Data *</label>
                  <input type="date" required max={today} value={form.saleDate} onChange={(e) => setForm((f) => ({ ...f, saleDate: e.target.value }))} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Cliente (opcional)</label>
                  <input value={form.buyerName} onChange={(e) => setForm((f) => ({ ...f, buyerName: e.target.value }))} placeholder="Nome do cliente ou nº do pedido" className={input} />
                </div>
              </div>
              <button type="submit" disabled={saving} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C400] px-4 py-3 text-sm font-bold text-[#0B1020] hover:bg-[#E6B800] disabled:opacity-50 cursor-pointer">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
                Salvar venda
              </button>
            </form>
          )}
          {products.length === 0 && (
            <p className="mt-2 text-xs text-slate-500">A Aptrade ainda não cadastrou os produtos deste projeto.</p>
          )}
        </div>
      )}

      {/* Por produto */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-3">
          <Package size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Estoque e vendas por produto</h2>
        </div>
        {data.products.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum produto cadastrado ainda.</p>
        ) : (
          <div className="space-y-3">
            {data.products.map((p) => {
              const pct = p.quantityImported > 0 ? Math.min(100, (p.sold / p.quantityImported) * 100) : 0;
              return (
                <div key={p.id || "none"}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-slate-200 truncate">{p.name}</span>
                    <span className="shrink-0 text-xs text-slate-400">
                      {p.sold} vendida(s){p.id ? ` · ${p.stock} em estoque` : ""} · <span className="text-emerald-400 font-semibold">{formatBRL(p.revenue)}</span>
                    </span>
                  </div>
                  {p.id && (
                    <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className="h-full bg-[#F5C400]" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Por canal */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-3">
          <Store size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Vendas por canal</h2>
        </div>
        {data.channels.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma venda registrada ainda.</p>
        ) : (
          <div className="space-y-3">
            {data.channels.map((c) => (
              <div key={c.channel}>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-200">{c.label}</span>
                  <span className="text-xs text-slate-400">{c.quantity} un. · <span className="text-emerald-400 font-semibold">{formatBRL(c.revenue)}</span></span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${(c.revenue / maxChannel) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Últimas vendas */}
      {data.sales.length > 0 && (
        <div className={card}>
          <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-3">
            <ShoppingCart size={14} className="text-slate-400" />
            <h2 className="text-sm font-semibold text-white">Últimas vendas</h2>
          </div>
          <ul className="divide-y divide-white/[0.04]">
            {data.sales.slice(0, 30).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-200 truncate">{s.quantity}× {s.product}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {new Date(s.date).toLocaleDateString("pt-BR")} · {s.channel}{s.buyer && s.buyer !== "Venda direta" ? ` · ${s.buyer}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-white">{formatBRL(s.total)}</span>
                  {canRegister && s.mine && !s.cycleClosed && (
                    <button onClick={() => remove(s.id)} disabled={deleting === s.id} aria-label="Desfazer venda" className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer">
                      {deleting === s.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
