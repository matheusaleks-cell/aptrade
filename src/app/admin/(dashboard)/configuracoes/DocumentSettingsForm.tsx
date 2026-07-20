"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FileStack, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";
import { parseDocCategories } from "@/lib/doc-categories";

interface DocumentSettingsFormProps {
  initialConfig: {
    investorDocCategories: string;
    ownerDocCategories: string;
  };
}

function toCsv(json: string, fallback: string[]): string {
  return parseDocCategories(json, fallback).join(", ");
}

export function DocumentSettingsForm({ initialConfig }: DocumentSettingsFormProps) {
  const [investorCsv, setInvestorCsv] = useState(
    toCsv(initialConfig.investorDocCategories, ["Contrato", "Comprovante", "Legal", "Fiscal", "Outros"])
  );
  const [ownerCsv, setOwnerCsv] = useState(
    toCsv(initialConfig.ownerDocCategories, ["Contrato Social", "Comprovante de Endereço", "Societário", "Outros"])
  );
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const investorList = investorCsv.split(",").map((s) => s.trim()).filter(Boolean);
    const ownerList = ownerCsv.split(",").map((s) => s.trim()).filter(Boolean);

    if (investorList.length === 0 || ownerList.length === 0) {
      toast.error("Informe ao menos uma categoria para cada perfil.");
      return;
    }

    setSaving(true);
    const res = await updateSystemConfig({
      investorDocCategories: JSON.stringify(investorList),
      ownerDocCategories: JSON.stringify(ownerList),
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Categorias de documentos atualizadas.");
    }
  }

  const inputClass =
    "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 font-medium focus:bg-white focus:outline-none focus:border-[#DF9A00] transition-all";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-2";

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4 border-b border-gray-100 pb-3">
          <FileStack size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Documentos Exigidos por Perfil</h3>
        </div>
        <p className="text-xs text-gray-500 mb-5 leading-relaxed">
          Categorias que aparecem no upload de documentos de cada perfil (KYC do investidor, homologação do tomador).
          Separe por vírgula. Isso substitui as listas que antes estavam fixas no código.
        </p>

        <div className="space-y-5">
          <div>
            <label className={labelClass}>Categorias — Investidor</label>
            <input value={investorCsv} onChange={(e) => setInvestorCsv(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Categorias — Tomador</label>
            <input value={ownerCsv} onChange={(e) => setOwnerCsv(e.target.value)} className={inputClass} />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          <CheckCircle size={16} />
          {saving ? "Salvando..." : "Salvar Categorias"}
        </button>
      </div>
    </div>
  );
}
