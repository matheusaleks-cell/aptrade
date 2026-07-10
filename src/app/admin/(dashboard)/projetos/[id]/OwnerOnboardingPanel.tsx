"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createProjectOwnerAccount,
  uploadOwnerDocument,
  deleteOwnerDocument,
  approveProjectOwnerAccess,
} from "@/lib/actions-project-owner";
import { DocumentUpload } from "@/components/DocumentUpload";
import { ShieldCheck, UserPlus } from "lucide-react";

interface OwnerDocument {
  id: string;
  name: string;
  type: string;
  category: string;
  size: string | null;
  createdAt: Date | string;
}

interface Owner {
  id: string;
  name: string;
  companyName: string | null;
  email: string;
  cpfCnpj: string | null;
  phone: string | null;
  address: string | null;
  approved: boolean;
  documents: OwnerDocument[];
}

export function OwnerOnboardingPanel({
  projectId,
  owner,
}: {
  projectId: string;
  owner: Owner | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const res = await createProjectOwnerAccount(projectId, formData);
    setLoading(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Conta do tomador criada com sucesso!");
      router.refresh();
    }
  }

  async function handleApprove() {
    if (!owner) return;
    setApproving(true);
    const res = await approveProjectOwnerAccess(owner.id, projectId);
    setApproving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Acesso liberado para o tomador.");
      router.refresh();
    }
  }

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";

  if (!owner) {
    return (
      <form onSubmit={handleCreate} className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <UserPlus size={16} />
          Nenhum tomador cadastrado ainda. Crie a conta para iniciar o cadastro completo.
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Razão Social / Nome da Empresa</label>
            <input name="companyName" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Nome do Responsável</label>
            <input name="name" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Email de Acesso</label>
            <input name="email" type="email" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Senha Provisória</label>
            <input name="password" type="password" required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>CNPJ / CPF</label>
            <input name="cpfCnpj" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Telefone</label>
            <input name="phone" className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Endereço</label>
            <input name="address" className={inputClass} />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {loading ? "Criando..." : "Criar Conta e Iniciar Cadastro"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className={labelClass}>Empresa</p>
          <p className="text-gray-800 font-medium">{owner.companyName}</p>
        </div>
        <div>
          <p className={labelClass}>Responsável</p>
          <p className="text-gray-800 font-medium">{owner.name}</p>
        </div>
        <div>
          <p className={labelClass}>Email</p>
          <p className="text-gray-800">{owner.email}</p>
        </div>
        <div>
          <p className={labelClass}>CNPJ / CPF</p>
          <p className="text-gray-800">{owner.cpfCnpj || "—"}</p>
        </div>
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100 bg-gray-50">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className={owner.approved ? "text-emerald-500" : "text-amber-500"} />
          <span className="text-sm font-medium text-gray-700">
            {owner.approved ? "Acesso liberado" : "Aguardando aprovação do cadastro"}
          </span>
        </div>
        {!owner.approved && (
          <button
            onClick={handleApprove}
            disabled={approving}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {approving ? "Liberando..." : "Liberar Acesso"}
          </button>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold text-gray-700 mb-3">Documentos da Empresa</p>
        <DocumentUpload
          documents={owner.documents}
          categories={["Contrato Social", "Comprovante de Endereço", "Societário", "Outros"]}
          onUpload={(data) =>
            uploadOwnerDocument({ ...data, userId: owner.id, projectId })
          }
          onDelete={(id) => deleteOwnerDocument(id, projectId)}
        />
      </div>
    </div>
  );
}
