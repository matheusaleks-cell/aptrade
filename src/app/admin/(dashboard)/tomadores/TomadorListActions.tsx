"use client";

import { useState } from "react";
import { Trash2, LockKeyholeOpen } from "lucide-react";
import { deleteProjectOwner, unlockProjectOwnerAccount } from "@/lib/actions-project-owner";
import { getActionError } from "@/lib/safe-action-client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function TomadorListActions({
  tomadorId,
  tomadorName,
  isLocked,
}: {
  tomadorId: string;
  tomadorName: string;
  isLocked?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Tem certeza que deseja excluir o tomador "${tomadorName}"?`)) {
      return;
    }

    setLoading(true);
    const result = await deleteProjectOwner({ id: tomadorId });
    const error = getActionError(result);
    if (error) {
      toast.error(error);
      setLoading(false);
    } else {
      toast.success("Tomador excluído com sucesso!");
      router.refresh();
    }
  }

  async function handleUnlock() {
    setUnlocking(true);
    const result = await unlockProjectOwnerAccount({ id: tomadorId });
    setUnlocking(false);
    const error = getActionError(result);
    if (error) {
      toast.error(error);
    } else {
      toast.success("Conta desbloqueada.");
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
