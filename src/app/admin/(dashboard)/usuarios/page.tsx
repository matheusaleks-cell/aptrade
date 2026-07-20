import { getUsersAdmin } from "@/lib/actions-users";
import { getActionError } from "@/lib/safe-action-client";
import Link from "next/link";
import { Contact, Eye, Lock, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { FilterBar } from "@/components/FilterBar";

const ROLE_LABELS: Record<string, string> = {
  INVESTOR: "Investidor",
  PROJECT_OWNER: "Tomador",
  ADMIN: "Admin",
};

export default async function UsuariosPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; role?: string }>;
}) {
  const sp = await searchParams;
  const page = parseInt(sp.page || "1", 10);
  const search = sp.search || "";
  const role = (sp.role as "ALL" | "INVESTOR" | "PROJECT_OWNER" | "ADMIN") || "ALL";

  const result = await getUsersAdmin({ page, limit: 15, search, role });
  const error = getActionError(result);

  if (error) {
    return <div className="p-6 text-red-600">Erro: {error}</div>;
  }

  const users = result?.data?.data ?? [];
  const total = result?.data?.total ?? 0;
  const totalPages = result?.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Usuários</h1>
          <p className="text-sm text-gray-500 mt-1">
            Visão unificada de todas as pessoas cadastradas na plataforma
          </p>
        </div>
        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
          <Contact size={14} />
          {total} cadastrado(s)
        </span>
      </div>

      <FilterBar
        basePath="/admin/usuarios"
        searchPlaceholder="Buscar por nome, email, CPF/CNPJ ou empresa..."
        filters={[
          {
            key: "role",
            label: "Todos os papéis",
            options: [
              { value: "INVESTOR", label: "Investidor" },
              { value: "PROJECT_OWNER", label: "Tomador" },
              { value: "ADMIN", label: "Admin" },
            ],
          },
        ]}
      />

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {users.length === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center">Nenhum usuário encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Nome</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Papel</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Email</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Status</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Projetos</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Cadastrado em</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center text-gray-600 text-xs font-medium">
                          {u.name.charAt(0)}
                        </div>
                        <span className="font-medium text-gray-700">{u.companyName || u.name}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-gray-600">{ROLE_LABELS[u.role] || u.role}</td>
                    <td className="py-2 px-3 text-gray-600">{u.email}</td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <StatusBadge status={u.approved ? "APPROVED" : "PENDING"} />
                        {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                          <span
                            title={`Bloqueado até ${new Date(u.lockedUntil).toLocaleString("pt-BR")}`}
                            className="flex items-center gap-1 text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full"
                          >
                            <Lock size={10} /> Bloqueado
                          </span>
                        )}
                        {u.totpEnabled && (
                          <span title="2FA ativo" className="text-emerald-600">
                            <ShieldCheck size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center text-gray-600">
                      {u.role === "PROJECT_OWNER" ? u.ownedProjectsCount : u.investmentsCount}
                    </td>
                    <td className="py-2 px-3 text-gray-500 text-xs">
                      {new Date(u.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-center gap-1">
                        <Link
                          href={`/admin/usuarios/${u.id}`}
                          className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Ver ficha completa"
                        >
                          <Eye size={14} className="text-gray-500" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
            <p className="text-xs text-gray-400">
              Página {page} de {totalPages}
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/admin/usuarios?page=${page - 1}${search ? `&search=${search}` : ""}${role !== "ALL" ? `&role=${role}` : ""}`}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/usuarios?page=${page + 1}${search ? `&search=${search}` : ""}${role !== "ALL" ? `&role=${role}` : ""}`}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Próxima
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
