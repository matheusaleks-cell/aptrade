"use client";

import { useState, useEffect } from "react";
import { requestInvestmentCancellation } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";

interface CancellationButtonProps {
  investmentId: string;
  withdrawalDeadline: string | null;
}

export function CancellationButton({ investmentId, withdrawalDeadline }: CancellationButtonProps) {
  const [loading, setLoading] = useState(false);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!withdrawalDeadline) return;
    const deadlineTime = new Date(withdrawalDeadline).getTime();
    
    // Atualiza o estado inicial
    setIsActive(deadlineTime > Date.now());

    // Configura um timer para desativar o botão quando o prazo expirar
    const delay = deadlineTime - Date.now();
    if (delay > 0) {
      const timer = setTimeout(() => {
        setIsActive(false);
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [withdrawalDeadline]);

  if (!isActive) return null;

  const handleCancel = async () => {
    const confirmCancel = window.confirm(
      "Direito de Arrependimento CVM\n\nVocê tem direito a desistir do seu aporte em até 5 dias úteis. Ao confirmar, esta operação de investimento será cancelada e os admins serão notificados para o estorno do pagamento.\n\nDeseja prosseguir com o cancelamento?"
    );
    if (!confirmCancel) return;

    setLoading(false);
    setLoading(true);
    try {
      const res = await requestInvestmentCancellation({ investmentId });
      const err = getActionError(res);
      if (err) {
        toast.error(err);
        return;
      }
      if (res?.data?.success) {
        toast.success("Investimento cancelado com sucesso. A capacidade da operação foi liberada.");
      }
    } catch (e) {
      toast.error("Falha ao solicitar desistência do aporte.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleCancel}
      disabled={loading}
      className="mt-2 w-full py-2 bg-red-500/10 hover:bg-red-500 hover:text-black border border-red-500/20 text-red-400 font-bold text-[10px] rounded-xl transition-all uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
    >
      <Undo2 size={11} />
      {loading ? "Cancelando..." : "Desistir do Aporte"}
    </button>
  );
}
