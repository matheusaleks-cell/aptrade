"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell, Wallet, TrendingUp } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";

interface NotificationSettingsFormProps {
  initialConfig: {
    notifyAdminsOnNewWithdrawal: boolean;
    notifyAdminsOnPendingInvestment: boolean;
  };
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? "bg-emerald-500" : "bg-gray-300"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

export function NotificationSettingsForm({ initialConfig }: NotificationSettingsFormProps) {
  const [notifyWithdrawal, setNotifyWithdrawal] = useState(initialConfig.notifyAdminsOnNewWithdrawal);
  const [notifyInvestment, setNotifyInvestment] = useState(initialConfig.notifyAdminsOnPendingInvestment);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    const res = await updateSystemConfig({
      notifyAdminsOnNewWithdrawal: notifyWithdrawal,
      notifyAdminsOnPendingInvestment: notifyInvestment,
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Preferências de notificação salvas.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4 border-b border-gray-100 pb-3">
          <Bell size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Alertas Proativos para o Time Administrativo</h3>
        </div>
        <p className="text-xs text-gray-500 mb-5 leading-relaxed">
          Hoje o admin só descobre pendências entrando manualmente em Aportes ou Saques. Ative para que todos os administradores recebam uma notificação no sino assim que algo precisar de atenção.
        </p>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-3">
              <Wallet size={16} className="text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-700">Nova solicitação de saque</p>
                <p className="text-xs text-gray-400">Notifica todos os admins quando um investidor pede um saque.</p>
              </div>
            </div>
            <Toggle checked={notifyWithdrawal} onChange={setNotifyWithdrawal} />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-3">
              <TrendingUp size={16} className="text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-700">Novo aporte pendente de confirmação</p>
                <p className="text-xs text-gray-400">Notifica todos os admins quando um investidor registra um aporte.</p>
              </div>
            </div>
            <Toggle checked={notifyInvestment} onChange={setNotifyInvestment} />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar Notificações"}
        </button>
      </div>
    </div>
  );
}
