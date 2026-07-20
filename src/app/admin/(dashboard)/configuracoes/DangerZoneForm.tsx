"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { resetSystemConfigToDefaults } from "@/lib/actions";

const CONFIRM_PHRASE = "RESETAR CONFIGURACOES";

export function DangerZoneForm() {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);

  const canConfirm = confirmText.trim().toUpperCase() === CONFIRM_PHRASE;

  async function handleReset() {
    if (!canConfirm) return;
    setLoading(true);
    const res = await resetSystemConfigToDefaults();
    setLoading(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Configurações restauradas ao padrão de fábrica.");
      setConfirmText("");
      router.refresh();
    }
  }

  return (
    <div className="bg-red-50 border border-red-200 rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 border-b border-red-200 pb-3">
        <AlertTriangle size={18} className="text-red-600" />
        <h3 className="text-sm font-semibold text-red-800">Zona de Risco</h3>
      </div>

      <p className="text-xs text-red-700 mb-5 leading-relaxed">
        Restaura <strong>todas as abas</strong> (Empresa, Fiscal, Regulatório, Segurança, Manutenção, Notificações) para os
        valores padrão de fábrica. A versão atual não é apagada — continua disponível no Histórico — mas passa a valer o
        padrão imediatamente. Esta ação não pode ser desfeita com um clique.
      </p>

      <label className="block text-xs font-semibold text-red-700 mb-2">
        Para confirmar, digite <span className="font-mono bg-red-100 px-1.5 py-0.5 rounded">{CONFIRM_PHRASE}</span> abaixo
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={CONFIRM_PHRASE}
          className="flex-1 px-4 py-2.5 bg-white border border-red-300 rounded-xl text-sm text-gray-800 font-medium focus:outline-none focus:border-red-500 transition-all"
        />
        <button
          type="button"
          onClick={handleReset}
          disabled={!canConfirm || loading}
          className="flex items-center justify-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
        >
          <RotateCcw size={14} />
          {loading ? "Restaurando..." : "Restaurar Padrão de Fábrica"}
        </button>
      </div>
    </div>
  );
}
