import { getProjectOwnersAdmin } from "@/lib/actions-project-owner";
import { getActionError } from "@/lib/safe-action-client";
import Link from "next/link";
import { Users, Eye, Trash2, UserPlus, Briefcase, Lock } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { TomadorListActions } from "./TomadorListActions";
import { FilterBar } from "@/components/FilterBar";

export default async function TomadoresPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const page = parseInt(sp.page || "1", 10);
  const search = sp.search || "";

  const result = await getProjectOwnersAdmin({ page, limit: 15, search });
  const error = getActionError(result);

  if (error) {
    return (
      <div className="p-6 text-red-600">
        Erro: {error}
      </div>
    );
  }

  const owners = result?.data?.data ?? [];
  const total = result?.data?.total ?? 0;
  const totalPages = result?.data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tomadores</h1>
          <p className="text-sm text-gray-500 mt-1">
            Empresas/pessoas que captam recursos através de projetos de importação
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-sm font-medium">
            <Briefcase size={14} />
            {total} cadastrado(s)
          </span>
          <Link
            href="/admin/tomadores/novo"
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            <UserPlus size={14} />
            Novo Tomador
          </Link>
        </div>
      </div>

      <FilterBar
        basePath="/admin/tomadores"
        searchPlaceholder="Buscar por empresa, responsável, email ou CNPJ/CPF..."
      />

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {owners.length === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center">
            Nenhum tomador encontrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="text-left py-2 px-3 font-medium">Empresa / Responsável</th>
                  <th className="text-left py-2 px-3 font-medium">Email</th>
                  <th className="text-left py-2 px-3 font-medium">CNPJ / CPF</th>
                  <th className="text-left py-2 px-3 font-medium">Projeto(s)</th>
                  <th className="text-center py-2 px-3 font-medium">Docs</th>
                  <th className="text-center py-2 px-3 font-medium">Status</th>
                  <th className="text-center py-2 px-3 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {owners.map((owner: any) => (
                  <tr key={owner.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 text-xs font-bold shrink-0">
                          {(owner.companyName || owner.name).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="block font-semibold text-gray-800">
                            {owner.companyName || "—"}
                          </span>
                          <span className="block text-xs text-gray-400">
                            Resp: {owner.name}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-gray-650">{owner.email}</td>
                    <td className="py-2 px-3 text-gray-655 font-mono text-xs">
                      {owner.cpfCnpj || "—"}
                    </td>
                    <td className="py-2 px-3 text-xs text-gray-600 max-w-xs">
                      {owner.projects.length === 0 ? (
                        <span className="text-gray-405">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {owner.projects.map((p: any) => (
                            <Link
                              key={p.id}
                              href={`/admin/projetos/${p.id}`}
                              className="px-2 py-0.5 bg-gray-100 hover:bg-emerald-50 text-gray-600 hover:text-emerald-700 rounded transition-colors border border-gray-200"
                            >
                              {p.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center text-gray-600">
                      {owner.documentsCount}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <StatusBadge status={owner.approved ? "APPROVED" : "PENDING"} />
                        {owner.lockedUntil && new Date(owner.lockedUntil) > new Date() && (
                          <span
                            title={`Bloqueado até ${new Date(owner.lockedUntil).toLocaleString("pt-BR")}`}
                            className="flex items-center gap-1 text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full"
                          >
                            <Lock size={10} /> Bloqueado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <Link
                          href={`/admin/tomadores/${owner.id}`}
                          className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Ver detalhes"
                        >
                          <Eye size={14} className="text-gray-500" />
                        </Link>
                        <TomadorListActions
                          tomadorId={owner.id}
                          tomadorName={owner.name}
                          isLocked={!!(owner.lockedUntil && new Date(owner.lockedUntil) > new Date())}
                        />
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
                  href={`/admin/tomadores?page=${page - 1}${search ? `&search=${search}` : ""}`}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/tomadores?page=${page + 1}${search ? `&search=${search}` : ""}`}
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
