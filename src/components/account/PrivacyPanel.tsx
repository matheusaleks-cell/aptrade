"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EyeOff, Download, Trash2, AlertTriangle } from "lucide-react";
import {
  getMyAccountPrefs,
  updateMyDisplayPrefs,
  exportMyData,
  requestAccountDeletion,
} from "@/lib/actions-account";

export function PrivacyPanel() {
  const [hideBalances, setHideBalances] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [deletionRequested, setDeletionRequested] = useState(false);

  useEffect(() => {
    getMyAccountPrefs().then((res) => {
      if ("data" in res && res.data) {
        setHideBalances(res.data.hideBalances);
        setDeletionRequested(!!res.data.deletionRequestedAt);
      }
    });
  }, []);

  async function handleToggleHideBalances(value: boolean) {
    setHideBalances(value);
    const res = await updateMyDisplayPrefs({ hideBalances: value });
    if (res?.error) {
      toast.error(res.error);
      setHideBalances(!value);
    } else {
      toast.success(value ? "Valores ocultos ativados." : "Valores visíveis novamente.");
    }
  }

  async function handleExport() {
    setExporting(true);
    const res = await exportMyData();
    setExporting(false);
    if (res?.error) {
      toast.error(res.error);
      return;
    }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `meus-dados-${Date.now()}.json`;
    link.click();
    toast.success("Seus dados foram exportados.");
  }

  async function handleRequestDeletion() {
    if (!confirm("Confirma a solicitação de exclusão da sua conta? Nosso time vai analisar e entrar em contato.")) return;
    setRequesting(true);
    const res = await requestAccountDeletion();
    setRequesting(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      setDeletionRequested(true);
      toast.success("Solicitação registrada. Nossa equipe entrará em contato.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center border-b border-white/5 pb-4">
        <div className="space-y-1 pr-4 flex items-center gap-2">
          <EyeOff size={15} className="text-[#F5C400] shrink-0" />
          <div>
            <span className="block text-xs font-bold text-slate-200">Modo Discreto</span>
            <span className="block text-[10px] text-slate-450 leading-relaxed">
              Oculta valores em reais na tela (útil em locais públicos).
            </span>
          </div>
        </div>
        <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={hideBalances}
            onChange={(e) => handleToggleHideBalances(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-black/60 rounded-full border border-white/10 peer peer-focus:outline-none peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 peer-checked:after:bg-[#F5C400] after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#F5C400]/10" />
        </label>
      </div>

      <div className="flex justify-between items-center border-b border-white/5 pb-4">
        <div className="pr-4">
          <span className="block text-xs font-bold text-slate-200">Baixar meus dados</span>
          <span className="block text-[10px] text-slate-450 leading-relaxed">
            Exporte um arquivo com seus dados cadastrais, investimentos/projetos e notificações (LGPD).
          </span>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-1.5 text-[11px] font-bold text-[#F5C400] hover:text-white bg-[#F5C400]/10 hover:bg-[#F5C400]/20 px-3 py-2 rounded-lg transition-all disabled:opacity-40 shrink-0"
        >
          <Download size={12} /> {exporting ? "Gerando..." : "Exportar"}
        </button>
      </div>

      <div className="flex justify-between items-center">
        <div className="pr-4">
          <span className="block text-xs font-bold text-red-400">Excluir minha conta</span>
          <span className="block text-[10px] text-slate-450 leading-relaxed">
            Envia uma solicitação de exclusão para nossa equipe, conforme a LGPD. Não é instantâneo — dados
            financeiros têm prazo de guarda regulatório.
          </span>
        </div>
        <button
          onClick={handleRequestDeletion}
          disabled={requesting || deletionRequested}
          className="flex items-center gap-1.5 text-[11px] font-bold text-red-400 hover:text-white bg-red-500/10 hover:bg-red-500 px-3 py-2 rounded-lg transition-all disabled:opacity-40 shrink-0"
        >
          <Trash2 size={12} /> {deletionRequested ? "Solicitado" : requesting ? "Enviando..." : "Solicitar"}
        </button>
      </div>

      {deletionRequested && (
        <div className="flex items-start gap-2 text-[10px] text-amber-400 bg-amber-500/5 rounded-lg p-3">
          <AlertTriangle size={12} className="shrink-0 mt-0.5" />
          Sua solicitação de exclusão foi registrada e está em análise pela nossa equipe.
        </div>
      )}
    </div>
  );
}
