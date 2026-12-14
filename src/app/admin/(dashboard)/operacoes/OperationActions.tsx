"use client";

import { updateOperationStatus } from "@/lib/actions";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Undo2 } from "lucide-react";

const statusFlow: Record<string, string[]> = {
  DRAFT: ["OPEN"],
  OPEN: ["FUNDING", "DRAFT"],
  FUNDING: ["IN_PROGRESS"],
  IN_PROGRESS: ["SOLD"],
  SOLD: ["SETTLED"],
};

// Rótulos de AÇÃO (o que o botão faz), não de estado — evita confundir com a etiqueta de status.
const actionLabels: Record<string, string> = {
  DRAFT: "Voltar para rascunho",
  OPEN: "Abrir captação",
  FUNDING: "Encerrar captação",
  IN_PROGRESS: "Iniciar importação",
  SOLD: "Marcar como vendida",
  SETTLED: "Liquidar operação",
};

export function OperationActions({
  operationId,
  currentStatus,
}: {
  operationId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const nextStatuses = statusFlow[currentStatus] || [];

  async function handleChange(newStatus: string) {
    const label = actionLabels[newStatus] || newStatus;
    if (!window.confirm(`Confirmar: ${label}?`)) return;
    setBusy(true);
    const res = await updateOperationStatus(operationId, newStatus);
    setBusy(false);
    if (res && "error" in res && res.error) {
      window.alert(res.error);
      return;
    }
    router.refresh();
  }

  if (nextStatuses.length === 0) return null;

  return (
    <div className="flex gap-1">
      {nextStatuses.map((status) => {
        const isBack = status === "DRAFT";
        return (
          <button
            key={status}
            onClick={() => handleChange(status)}
            disabled={busy}
            className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
              isBack
                ? "border-gray-200 text-gray-500 hover:bg-gray-100"
                : "border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100"
            }`}
          >
            {isBack ? <Undo2 size={12} /> : null}
            {actionLabels[status] || status}
            {isBack ? null : <ArrowRight size={12} />}
          </button>
        );
      })}
    </div>
  );
}
