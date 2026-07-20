"use client";

import { useState } from "react";
import { approveKyc, rejectKyc } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface Checklist {
  documentoLegivel: boolean;
  fotoConfere: boolean;
  dadosConferem: boolean;
}

export function KycActions({ documentId }: { documentId: string }) {
  const [showReject, setShowReject] = useState(false);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [checklist, setChecklist] = useState<Checklist>({
    documentoLegivel: false,
    fotoConfere: false,
    dadosConferem: false,
  });
  const router = useRouter();

  const checklistItems: { key: keyof Checklist; label: string }[] = [
    { key: "documentoLegivel", label: "Documento está legível e sem cortes" },
    { key: "fotoConfere", label: "Foto/selfie confere com o titular do documento" },
    { key: "dadosConferem", label: "Dados do documento batem com o cadastro" },
  ];

  const allChecked = Object.values(checklist).every(Boolean);

  function buildReviewNote() {
    return JSON.stringify({ checklist, note: note.trim() || undefined });
  }

  async function handleApprove() {
    if (!allChecked) {
      toast.error("Confirme todos os itens do checklist antes de aprovar.");
      return;
    }
    setLoading(true);
    const res = await approveKyc({ documentId, reviewNote: buildReviewNote() });
    setLoading(false);
    const error = getActionError(res);
    if (error) { toast.error(error); return; }
    toast.success("KYC aprovado.");
    router.refresh();
  }

  async function handleReject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!note.trim()) {
      toast.error("Descreva o motivo da rejeição no campo de observações.");
      return;
    }
    setLoading(true);
    const res = await rejectKyc({ documentId, reviewNote: buildReviewNote() });
    setLoading(false);
    const error = getActionError(res);
    if (error) { toast.error(error); return; }
    toast.success("KYC rejeitado.");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Checklist de revisão</p>
        {checklistItems.map((item) => (
          <label key={item.key} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={checklist[item.key]}
              onChange={(e) => setChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))}
              className="rounded border-gray-300"
            />
            {item.label}
          </label>
        ))}
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Observações da revisão (obrigatório em caso de rejeição)..."
          rows={2}
          className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 mt-1"
        />
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleApprove}
          disabled={loading}
          className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          Aprovar
        </button>
        <button
          onClick={() => setShowReject(!showReject)}
          disabled={loading}
          className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
        >
          Rejeitar
        </button>
      </div>

      {showReject && (
        <form onSubmit={handleReject}>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            Confirmar Rejeição (usa a observação acima)
          </button>
        </form>
      )}
    </div>
  );
}
