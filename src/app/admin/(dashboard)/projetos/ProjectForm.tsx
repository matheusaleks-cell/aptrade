"use client";

import { useState } from "react";
import { createProject } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { Plus } from "lucide-react";
import { PercentInput } from "@/components/inputs/PercentInput";

export function ProjectForm() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await createProject({
      name: formData.get("name") as string,
      description: (formData.get("description") as string) || undefined,
      productCategory: formData.get("productCategory") as string,
      maxCycles: parseInt(formData.get("maxCycles") as string) || 1,
      profitSplitPct: parseFloat(formData.get("profitSplitPct") as string) || 0.5,
      payoutRule: (formData.get("payoutRule") as string) || "AT_SETTLEMENT",
      riskLevel: (formData.get("riskLevel") as string) as "BAIXO" | "MEDIO" | "ALTO",
      ownerRating: (formData.get("ownerRating") as string) as "A" | "B" | "C" | "D" | "E",
    });

    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Projeto criado com sucesso!" });
      (e.target as HTMLFormElement).reset();
      setTimeout(() => window.location.reload(), 1000);
    }
    setLoading(false);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
      >
        <Plus size={16} />
        Novo Projeto
      </button>
    );
  }

  function handleAutofill() {
    const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
    const form = document.querySelector("form") as HTMLFormElement | null;
    if (form) {
      (form.elements.namedItem("name") as HTMLInputElement).value = `Importação Lote ${rand}`;
      (form.elements.namedItem("productCategory") as HTMLInputElement).value = "8471.30.12"; // mock NCM
      (form.elements.namedItem("description") as HTMLTextAreaElement).value = "Importação aérea de componentes de hardware para distribuição nacional.";
      (form.elements.namedItem("maxCycles") as HTMLInputElement).value = "3";
      (form.elements.namedItem("payoutRule") as HTMLSelectElement).value = "AT_SETTLEMENT";
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-700">Novo Projeto</h3>
        {process.env.NODE_ENV !== "production" && (
          <button
            type="button"
            onClick={handleAutofill}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-xs font-medium transition-colors"
          >
            Preencher Teste
          </button>
        )}
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-lg text-sm mb-4 ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
          <input
            name="name"
            required
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="Ex: Importação Vezir VR12"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Categoria do Produto (NCM)
          </label>
          <input
            name="productCategory"
            required
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="Ex: 8413.70.10"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
          <textarea
            name="description"
            rows={2}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="Descrição do projeto de investimento"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Max Ciclos</label>
          <input
            name="maxCycles"
            type="number"
            min={1}
            defaultValue={1}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Split do Investidor (%)
          </label>
          <PercentInput
            name="profitSplitPct"
            scale="fraction"
            defaultValue={0.5}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Regra de Payout
          </label>
          <select
            name="payoutRule"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="AT_SETTLEMENT">Liquidar no Encerramento</option>
            <option value="REINVEST">Reinvestir Automaticamente</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Nível de Risco
          </label>
          <select
            name="riskLevel"
            defaultValue="MEDIO"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="BAIXO">Baixo</option>
            <option value="MEDIO">Médio</option>
            <option value="ALTO">Alto</option>
          </select>
          <p className="text-xs text-gray-400 mt-1">Usado para bloquear aporte incompatível com o perfil do investidor.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Rating do Tomador
          </label>
          <select
            name="ownerRating"
            defaultValue="C"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
            <option value="D">D</option>
            <option value="E">E</option>
          </select>
        </div>

        <div className="md:col-span-2 flex gap-3">
          <button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {loading ? "Criando..." : "Criar Projeto"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-6 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
