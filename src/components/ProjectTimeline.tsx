"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { postAdminUpdate } from "@/lib/actions-timeline";
import { MessageSquare, CreditCard, FileCheck, Ship, CheckCircle2, Send } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface TimelineEvent {
  id: string;
  type: string;
  title: string;
  message: string | null;
  createdAt: string | Date;
  document: { id: string; name: string; category: string } | null;
  createdByUser: { name: string; role: string } | null;
}

const ICONS: Record<string, LucideIcon> = {
  SIMULATION_ACCEPTED: CheckCircle2,
  PAYMENT_REQUESTED: CreditCard,
  PAYMENT_PROOF_SENT: FileCheck,
  PAYMENT_CONFIRMED: CheckCircle2,
  LOT_STATUS_CHANGED: Ship,
  ADMIN_UPDATE: MessageSquare,
  DOCUMENT_ADDED: FileCheck,
};

export function ProjectTimeline({
  projectId,
  events,
  canPost = false,
}: {
  projectId: string;
  events: TimelineEvent[];
  canPost?: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [posting, setPosting] = useState(false);

  async function handlePost() {
    if (!title.trim()) {
      toast.error("Informe um título para a atualização.");
      return;
    }
    setPosting(true);
    const res = await postAdminUpdate({ projectId, title: title.trim(), message: message.trim() || undefined });
    setPosting(false);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Atualização publicada na linha do tempo.");
    setTitle("");
    setMessage("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canPost && (
        <div className="p-4 rounded-2xl border border-white/[0.06] bg-white/[0.015] space-y-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da atualização (ex: Mercadoria embarcada no porto de origem)"
            className="w-full px-3 py-2 bg-white/[0.03] border border-white/[0.08] rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#F5C400]/40"
          />
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder="Detalhes (opcional)..."
            className="w-full px-3 py-2 bg-white/[0.03] border border-white/[0.08] rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#F5C400]/40"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePost}
              disabled={posting}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#F5C400] text-black rounded-lg text-xs font-bold hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Send size={12} />
              {posting ? "Publicando..." : "Publicar Atualização"}
            </button>
          </div>
        </div>
      )}

      {events.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">Nenhum evento registrado ainda.</p>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const Icon = ICONS[ev.type] || MessageSquare;
            return (
              <div key={ev.id} className="flex gap-3 p-4 rounded-2xl border border-white/[0.03] bg-white/[0.015]">
                <div className="shrink-0 w-8 h-8 rounded-full bg-[#F5C400]/10 border border-[#F5C400]/20 flex items-center justify-center">
                  <Icon size={14} className="text-[#F5C400]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">{ev.title}</p>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {new Date(ev.createdAt).toLocaleString("pt-BR")}
                    </span>
                  </div>
                  {ev.message && <p className="text-xs text-slate-400 mt-1 leading-relaxed">{ev.message}</p>}
                  {ev.document && (
                    <p className="text-[10px] text-emerald-400 mt-1.5 font-semibold">📎 {ev.document.name}</p>
                  )}
                  {ev.createdByUser && <p className="text-[10px] text-slate-600 mt-1">por {ev.createdByUser.name}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
