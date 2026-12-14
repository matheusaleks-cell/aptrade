"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  getOperationCycles,
  registerCycleSale,
  deleteCycleSale,
  closeCycle,
} from "@/lib/actions-cycles";
import { formatBRL } from "@/lib/calculations";
import { getActionError } from "@/lib/safe-action-client";
import { StatusBadge } from "@/components/StatusBadge";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { Plus, Trash2, Lock, TrendingUp } from "lucide-react";

interface Lot {
  id: string;
  batchCode: string;
  status: string;
  quantityItems: number;
  remainingQty: number;
  realizedMarginPct: number | null;
}

interface Sale {
  id: string;
  buyerName: string;
  quantity: number;
  unitPrice: number;
  totalValue: number;
  saleDate: string | Date;
  lotCode: string | null;
  customerName: string | null;
}

interface Cycle {
  id: string;
  cycleNumber: number;
  quantity: number;
  grossRevenue: number;
  totalCost: number;
  investorShare: number;
  companyShare: number;
  aptradeShare?: number;
  status: string;
  sales: Sale[];
}

interface CyclesData {
  projectName: string;
  profitSplitPct: number;
  lots: Lot[];
  cycles: Cycle[];
}

export function CycleManager({ operationId }: { operationId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CyclesData | null>(null);
  const [saving, setSaving] = useState(false);

  const [lotId, setLotId] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState(0);
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));

  async function load() {
    setLoading(true);
    const res = await getOperationCycles(operationId);
    setLoading(false);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    setData(res.data);
  }

  async function handleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !data) await load();
  }

  async function handleRegisterSale(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lotId || !buyerName.trim() || !quantity || unitPrice <= 0) {
      toast.error("Preencha lote, comprador, quantidade e preço unitário.");
      return;
    }
    setSaving(true);
    const res = await registerCycleSale({
      operationId,
      lotId,
      buyerName: buyerName.trim(),
      quantity: parseInt(quantity, 10),
      unitPrice,
      saleDate,
    });
    setSaving(false);
    const error = getActionError(res);
    if (error) {
      toast.error(error);
    } else {
      toast.success("Venda registrada e ciclo atualizado.");
      setBuyerName("");
      setQuantity("");
      setUnitPrice(0);
      await load();
    }
  }

  async function handleDeleteSale(saleId: string) {
    const res = await deleteCycleSale({ saleId });
    const error = getActionError(res);
    if (error) {
      toast.error(error);
    } else {
      toast.success("Venda removida.");
      await load();
    }
  }

  async function handleCloseCycle(cycleId: string) {
    const res = await closeCycle({ cycleId });
    const error = getActionError(res);
    if (error) {
      toast.error(error);
    } else {
      toast.success("Ciclo fechado. Distribuição consolidada.");
      await load();
    }
  }

  const sellableLots = data?.lots.filter((l) => l.remainingQty > 0) ?? [];
  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";

  if (!open) {
    return (
      <button
        onClick={handleOpen}
        className="mt-3 ml-4 flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
      >
        <TrendingUp size={14} />
        Ciclos de Venda
      </button>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-700">Ciclos de Venda e Distribuição</h4>
        <button onClick={handleOpen} className="text-xs text-gray-400 hover:text-gray-600">
          Fechar
        </button>
      </div>

      {loading && <p className="text-xs text-gray-400">Carregando...</p>}

      {data && (
        <div className="space-y-4">
          {sellableLots.length === 0 ? (
            <p className="text-xs text-gray-400">
              Nenhum lote com saldo disponível para venda (é preciso ter um lote com status Disponível ou Liquidado e quantidade em estoque).
            </p>
          ) : (
            <form onSubmit={handleRegisterSale} className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end bg-gray-50 p-3 rounded-lg">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Lote</label>
                <select value={lotId} onChange={(e) => setLotId(e.target.value)} className={inputClass}>
                  <option value="">Selecione...</option>
                  {sellableLots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.batchCode} ({l.remainingQty} un. disp.)
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Comprador</label>
                <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className={inputClass} placeholder="Nome do cliente" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Qtd</label>
                <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Preço Unit. (R$)</label>
                <CurrencyInput value={unitPrice} onChange={setUnitPrice} className={inputClass} />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Data da Venda</label>
                <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} className={inputClass} />
              </div>
              <div className="col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <Plus size={13} />
                  {saving ? "Registrando..." : "Registrar Venda"}
                </button>
              </div>
            </form>
          )}

          {data.cycles.length === 0 ? (
            <p className="text-xs text-gray-400">Nenhum ciclo registrado ainda para esta operação.</p>
          ) : (
            <div className="space-y-3">
              {data.cycles.map((cycle) => (
                <div key={cycle.id} className="border border-gray-200 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-700">Ciclo #{cycle.cycleNumber}</span>
                      <StatusBadge status={cycle.status} />
                    </div>
                    {cycle.status === "PENDING" && (
                      <button
                        onClick={() => handleCloseCycle(cycle.id)}
                        className="flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-medium hover:bg-emerald-100"
                      >
                        <Lock size={12} />
                        Fechar Ciclo
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs mb-2">
                    <div>
                      <p className="text-gray-400">Qtd Vendida</p>
                      <p className="font-semibold text-gray-700">{cycle.quantity}</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Faturamento</p>
                      <p className="font-semibold text-gray-700">{formatBRL(cycle.grossRevenue)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Custo</p>
                      <p className="font-semibold text-gray-700">{formatBRL(cycle.totalCost)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Investidor</p>
                      <p className="font-semibold text-emerald-600">{formatBRL(cycle.investorShare)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Tomador</p>
                      <p className="font-semibold text-blue-600">{formatBRL(cycle.companyShare)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400">Aptrade</p>
                      <p className="font-semibold text-amber-600">{formatBRL(cycle.aptradeShare ?? 0)}</p>
                    </div>
                  </div>

                  {cycle.sales.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-gray-100 text-gray-400">
                            <th className="text-left py-1 px-1">Comprador</th>
                            <th className="text-left py-1 px-1">Lote</th>
                            <th className="text-right py-1 px-1">Qtd</th>
                            <th className="text-right py-1 px-1">Preço Unit.</th>
                            <th className="text-right py-1 px-1">Total</th>
                            <th className="text-left py-1 px-1">Data</th>
                            {cycle.status === "PENDING" && <th className="py-1 px-1" />}
                          </tr>
                        </thead>
                        <tbody>
                          {cycle.sales.map((sale) => (
                            <tr key={sale.id} className="border-b border-gray-50">
                              <td className="py-1 px-1 text-gray-700">{sale.buyerName}</td>
                              <td className="py-1 px-1 text-gray-500">{sale.lotCode ?? "—"}</td>
                              <td className="py-1 px-1 text-right text-gray-700">{sale.quantity}</td>
                              <td className="py-1 px-1 text-right text-gray-700">{formatBRL(sale.unitPrice)}</td>
                              <td className="py-1 px-1 text-right text-gray-700">{formatBRL(sale.totalValue)}</td>
                              <td className="py-1 px-1 text-gray-500">
                                {new Date(sale.saleDate).toLocaleDateString("pt-BR")}
                              </td>
                              {cycle.status === "PENDING" && (
                                <td className="py-1 px-1 text-right">
                                  <button
                                    onClick={() => handleDeleteSale(sale.id)}
                                    className="text-red-400 hover:text-red-600"
                                    title="Remover venda"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
