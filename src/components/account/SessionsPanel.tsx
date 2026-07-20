"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Monitor, ShieldCheck, LogOut } from "lucide-react";
import { getMySessions, revokeSession, revokeOtherSessions } from "@/lib/actions-account";

interface SessionItem {
  id: string;
  device: string;
  createdAt: Date | string;
  isCurrent: boolean;
}

export function SessionsPanel() {
  const [sessions, setSessions] = useState<SessionItem[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);

  async function load() {
    const res = await getMySessions();
    if ("data" in res && res.data) setSessions(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRevoke(id: string) {
    setBusyId(id);
    const res = await revokeSession(id);
    setBusyId(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Sessão encerrada.");
      load();
    }
  }

  async function handleRevokeOthers() {
    setRevokingOthers(true);
    const res = await revokeOtherSessions();
    setRevokingOthers(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Todas as outras sessões foram encerradas.");
      load();
    }
  }

  if (!sessions) {
    return <p className="text-xs text-slate-500">Carregando dispositivos conectados...</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Monitor size={15} className="text-[#F5C400]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">Dispositivos Conectados</h4>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={handleRevokeOthers}
            disabled={revokingOthers}
            className="text-[11px] font-bold text-red-400 hover:text-red-300 disabled:opacity-40"
          >
            {revokingOthers ? "Encerrando..." : "Encerrar todas as outras"}
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <p className="text-xs text-slate-500">Nenhuma sessão ativa encontrada.</p>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between p-3 rounded-xl border border-white/[0.06] bg-white/[0.02]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-200">{s.device}</span>
                  {s.isCurrent && (
                    <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                      <ShieldCheck size={9} /> Este dispositivo
                    </span>
                  )}
                </div>
                <span className="block text-[10px] text-slate-500 mt-0.5">
                  Conectado desde {new Date(s.createdAt).toLocaleString("pt-BR")}
                </span>
              </div>
              {!s.isCurrent && (
                <button
                  onClick={() => handleRevoke(s.id)}
                  disabled={busyId === s.id}
                  title="Encerrar sessão"
                  className="p-2 hover:bg-red-500/10 rounded-lg text-slate-400 hover:text-red-400 transition-colors disabled:opacity-40"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
