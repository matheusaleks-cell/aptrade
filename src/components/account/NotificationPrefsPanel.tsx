"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getMyAccountPrefs, updateMyNotificationPrefs } from "@/lib/actions-account";

interface Prefs {
  notifyOpportunities: boolean;
  notifyTransactions: boolean;
  notifyDocuments: boolean;
}

const DEFAULT_PREFS: Prefs = {
  notifyOpportunities: true,
  notifyTransactions: true,
  notifyDocuments: true,
};

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
      <div className="w-9 h-5 bg-black/60 rounded-full border border-white/10 peer peer-focus:outline-none peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 peer-checked:after:bg-[#F5C400] after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#F5C400]/10" />
    </label>
  );
}

export function NotificationPrefsPanel({
  showOpportunities = true,
  transactionsLabel = "Liquidações e Distribuição de Lucros",
  transactionsDesc = "Avisos quando aportes, saques e o andamento logístico da carga forem atualizados.",
  documentsLabel = "Documentos e Aprovações",
  documentsDesc = "Avisos sobre KYC, contratos e liberação de acesso.",
}: {
  showOpportunities?: boolean;
  transactionsLabel?: string;
  transactionsDesc?: string;
  documentsLabel?: string;
  documentsDesc?: string;
}) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getMyAccountPrefs().then((res) => {
      if ("data" in res && res.data) setPrefs(res.data);
      setLoaded(true);
    });
  }, []);

  async function handleToggle(key: keyof Prefs, value: boolean) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    const res = await updateMyNotificationPrefs({ [key]: value });
    if (res?.error) {
      toast.error(res.error);
      setPrefs((prev) => ({ ...prev, [key]: !value }));
    } else {
      toast.success("Preferências de notificação atualizadas!");
    }
  }

  if (!loaded) {
    return <p className="text-xs text-slate-500">Carregando preferências...</p>;
  }

  return (
    <div className="space-y-4">
      {showOpportunities && (
        <div className="flex justify-between items-center border-b border-white/5 pb-3">
          <div className="space-y-1 pr-4">
            <span className="block text-xs font-bold text-slate-200">Abertura de Captações</span>
            <span className="block text-[10px] text-slate-450 leading-relaxed">
              Fique sabendo no exato momento em que um novo lote de importação for aberto para aportes.
            </span>
          </div>
          <Toggle checked={prefs.notifyOpportunities} onChange={(v) => handleToggle("notifyOpportunities", v)} />
        </div>
      )}

      <div className="flex justify-between items-center border-b border-white/5 pb-3">
        <div className="space-y-1 pr-4">
          <span className="block text-xs font-bold text-slate-200">{transactionsLabel}</span>
          <span className="block text-[10px] text-slate-455 leading-relaxed">{transactionsDesc}</span>
        </div>
        <Toggle checked={prefs.notifyTransactions} onChange={(v) => handleToggle("notifyTransactions", v)} />
      </div>

      <div className="flex justify-between items-center">
        <div className="space-y-1 pr-4">
          <span className="block text-xs font-bold text-slate-200">{documentsLabel}</span>
          <span className="block text-[10px] text-slate-455 leading-relaxed">{documentsDesc}</span>
        </div>
        <Toggle checked={prefs.notifyDocuments} onChange={(v) => handleToggle("notifyDocuments", v)} />
      </div>
    </div>
  );
}
