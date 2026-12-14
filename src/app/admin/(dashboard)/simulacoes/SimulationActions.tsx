"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Pencil, FileText, Loader2 } from "lucide-react";
import { updateSimulationStatus } from "@/lib/actions-simulations";
import { getActionError } from "@/lib/safe-action-client";

/** Botões de ação de uma simulação salva (lista e página de detalhes). */
export function SimulationActions({
  id,
  name,
  status,
  projectId,
  size = "sm",
}: {
  id: string;
  name: string;
  status: string;
  projectId?: string | null;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [deciding, setDeciding] = useState(false);
  const pad = size === "md" ? "px-4 py-2 text-sm" : "px-3 py-1.5 text-xs";

  async function decide(next: "ACEITA" | "RECUSADA") {
    const msg =
      next === "ACEITA"
        ? `Aprovar "${name}"? O projeto será criado e começa a fase de documentação.`
        : `Reprovar "${name}"?`;
    if (!window.confirm(msg)) return;
    setDeciding(true);
    const res = await updateSimulationStatus({ id, status: next });
    setDeciding(false);
    const error = getActionError(res);
    if (error) return toast.error(error);
    const waiting = res?.data?.data?.waitingForOtherSide;
    if (next === "RECUSADA") toast.success("Simulação reprovada.");
    else if (waiting) toast.success("Lado registrado como aceito. Aguardando a outra parte.");
    else toast.success("Simulação aprovada! Projeto criado.");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {status === "ENVIADA" && (
        <>
          <Link
            href={`/admin/simulador?editar=${id}`}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-gray-100 font-medium text-gray-700 hover:bg-gray-200 transition-colors ${pad}`}
          >
            <Pencil size={13} />
            Editar
          </Link>
          <button
            onClick={() => decide("ACEITA")}
            disabled={deciding}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors disabled:opacity-50 cursor-pointer ${pad}`}
          >
            {deciding ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
            Aprovar
          </button>
          <button
            onClick={() => decide("RECUSADA")}
            disabled={deciding}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-red-50 font-semibold text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50 cursor-pointer ${pad}`}
          >
            <XCircle size={13} />
            Reprovar
          </button>
        </>
      )}
      {status === "ACEITA" && projectId && (
        <Link
          href={`/admin/projetos/${projectId}#documentacao`}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-50 font-semibold text-blue-700 hover:bg-blue-100 transition-colors ${pad}`}
        >
          <FileText size={13} />
          Documentação
        </Link>
      )}
    </div>
  );
}

export function SimulationStatusBadge({ status, hasParties }: { status: string; hasParties: boolean }) {
  const map: Record<string, [string, string]> = {
    ACEITA: ["Aprovada", "bg-emerald-50 text-emerald-700"],
    RECUSADA: ["Reprovada", "bg-red-50 text-red-600"],
    ENVIADA: hasParties ? ["Aguardando as partes", "bg-amber-50 text-amber-700"] : ["Aguardando aprovação", "bg-gray-100 text-gray-600"],
  };
  const [label, cls] = map[status] ?? [status, "bg-gray-100 text-gray-600"];
  return <span className={`inline-block text-xs px-2 py-1 rounded-full font-medium ${cls}`}>{label}</span>;
}
