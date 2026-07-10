"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteProjectOwner } from "@/lib/actions-project-owner";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function TomadorListActions({
  tomadorId,
  tomadorName,
}: {
  tomadorId: string;
  tomadorName: string;
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Tem certeza que deseja excluir o tomador "${tomadorName}"?`)) {
      return;
    }

    setLoading(true);
    const result = await deleteProjectOwner(tomadorId);
    if (result?.error) {
      toast.error(result.error);
      setLoading(false);
    } else {
      toast.success("Tomador excluído com sucesso!");
      router.refresh();
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-1.5 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
      title="Excluir"
    >
      <Trash2 size={14} className="text-red-400" />
    </button>
  );
}
