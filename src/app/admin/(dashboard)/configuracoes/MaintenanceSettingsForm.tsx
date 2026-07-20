"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, PowerOff, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";

interface MaintenanceSettingsFormProps {
  initialConfig: {
    maintenanceMode: boolean;
    maintenanceMessage: string | null;
  };
}

export function MaintenanceSettingsForm({ initialConfig }: MaintenanceSettingsFormProps) {
  const [maintenanceMode, setMaintenanceMode] = useState(initialConfig.maintenanceMode);
  const [message, setMessage] = useState(initialConfig.maintenanceMessage ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    const res = await updateSystemConfig({
      maintenanceMode,
      maintenanceMessage: message.trim() || null,
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        maintenanceMode
          ? "Modo manutenção ativado — investidores e tomadores não conseguem mais logar."
          : "Modo manutenção desativado."
      );
    }
  }

  return (
    <div className="space-y-6">
      <div
        className={`rounded-2xl border p-6 shadow-sm transition-colors ${
          maintenanceMode ? "bg-red-50 border-red-200" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex items-center gap-2 mb-4 border-b border-black/5 pb-3">
          <PowerOff size={18} className={maintenanceMode ? "text-red-600" : "text-gray-500"} />
          <h3 className="text-sm font-semibold text-gray-800">Modo Manutenção</h3>
        </div>

        <p className="text-xs text-gray-500 mb-5 leading-relaxed">
          Quando ativado, investidores e tomadores não conseguem fazer login no portal e veem a mensagem abaixo. O login administrativo continua funcionando normalmente, para que você possa desativar o modo manutenção.
        </p>

        <label className="flex items-center gap-3 cursor-pointer mb-5 select-none w-fit">
          <button
            type="button"
            role="switch"
            aria-checked={maintenanceMode}
            onClick={() => setMaintenanceMode((v) => !v)}
            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
              maintenanceMode ? "bg-red-500" : "bg-gray-300"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                maintenanceMode ? "translate-x-5" : ""
              }`}
            />
          </button>
          <span className={`text-sm font-semibold ${maintenanceMode ? "text-red-700" : "text-gray-600"}`}>
            {maintenanceMode ? "Ativado — portal bloqueado para clientes" : "Desativado — portal funcionando normalmente"}
          </span>
        </label>

        <label className="block text-xs font-semibold text-gray-600 mb-2">Mensagem exibida aos usuários</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          placeholder="Ex: Estamos em manutenção programada. Voltamos às 14h. Em caso de urgência, contate o suporte."
          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 focus:bg-white focus:outline-none focus:border-[#DF9A00] transition-all"
        />

        {maintenanceMode && (
          <div className="flex items-start gap-2 mt-4 text-xs text-red-700 bg-red-100/60 rounded-lg p-3">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            Enquanto ativado, nenhum investidor ou tomador consegue acessar o portal.
          </div>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          <CheckCircle size={16} />
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </div>
  );
}
