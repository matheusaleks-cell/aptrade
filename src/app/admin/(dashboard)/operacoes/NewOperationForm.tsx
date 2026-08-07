"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createOperation } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";

interface ProjectOption {
  id: string;
  name: string;
}

export function NewOperationForm({ projects }: { projects: ProjectOption[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await createOperation({
      operationCode: fd.get("operationCode") as string,
      projectId: fd.get("projectId") as string,
      totalAmount: parseFloat(fd.get("totalAmount") as string),
      minInvestment: fd.get("minInvestment") ? parseFloat(fd.get("minInvestment") as string) : undefined,
      modality: fd.get("modality") as string,
      fixedRateMonthly: fd.get("fixedRateMonthly") ? parseFloat(fd.get("fixedRateMonthly") as string) : undefined,
      expectedMonths: fd.get("expectedMonths") ? parseInt(fd.get("expectedMonths") as string, 10) : undefined,
    });
    setLoading(false);
    const error = getActionError(res);
    if (error) { toast.error(error); return; }
    toast.success("Operação criada!");
    setShowForm(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          <Plus size={16} /> Nova Operação
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Nova Operação de Captação</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Projeto *</label>
              <select name="projectId" required className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">Selecione...</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Código da Operação *</label>
              <input name="operationCode" required placeholder="Ex: OP-2026-001" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Meta de Captação *</label>
              <CurrencyInput name="totalAmount" required className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Aporte Mínimo</label>
              <CurrencyInput name="minInvestment" defaultValue={1000} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Modalidade</label>
              <select name="modality" defaultValue="PROFIT_SHARE" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="PROFIT_SHARE">Profit Share</option>
                <option value="FIXED">Renda Fixa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Prazo Estimado (meses)</label>
              <input name="expectedMonths" type="number" min={1} defaultValue={6} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" disabled={loading} className="bg-emerald-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50">
                {loading ? "Criando..." : "Criar Operação"}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
