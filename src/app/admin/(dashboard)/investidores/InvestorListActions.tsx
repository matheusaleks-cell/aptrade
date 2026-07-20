"use client";

import { useState } from "react";
import { Trash2, LockKeyholeOpen } from "lucide-react";
import { deleteInvestor, unlockInvestorAccount } from "@/lib/actions-investors";
import { getActionError } from "@/lib/safe-action-client";
import { useRouter } from "next/navigation";

export function InvestorListActions({
  investorId,
  investorName,
  isLocked,
}: {
  investorId: string;
  investorName: string;
  isLocked?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Tem certeza que deseja excluir o investidor "${investorName}"?`)) {
      return;
    }

    setLoading(true);
    const result = await deleteInvestor({ id: investorId });
    const error = getActionError(result);
    if (error) {
      alert(error);
      setLoading(false);
    } else {
      router.refresh();
    }
  }

  async function handleUnlock() {
    setUnlocking(true);
    const result = await unlockInvestorAccount({ id: investorId });
    setUnlocking(false);
    const error = getActionError(result);
    if (error) {
      alert(error);
    } else {
      router.refresh();
    }
  }

  return (
    <>
      {isLocked && (
        <button
          onClick={handleUnlock}
          disabled={unlocking}
          className="p-1.5 hover:bg-amber-50 rounded-lg transition-colors disabled:opacity-50"
          title="Desbloquear conta"
        >
          <LockKeyholeOpen size={14} className="text-amber-500" />
        </button>
      )}
      <button
        onClick={handleDelete}
        disabled={loading}
        className="p-1.5 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
        title="Excluir"
      >
        <Trash2 size={14} className="text-red-400" />
      </button>
    </>
  );
}
