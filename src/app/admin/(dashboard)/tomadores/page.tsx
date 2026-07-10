import { getProjectOwners } from "@/lib/actions-project-owner";
import Link from "next/link";
import { Briefcase, ShieldCheck, ShieldAlert } from "lucide-react";

export default async function TomadoresPage() {
  const res = await getProjectOwners();
  const owners = "data" in res && res.data ? res.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tomadores</h1>
        <p className="text-sm text-gray-500 mt-1">
          Empresas/pessoas que captam recursos através de um projeto de importação
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Briefcase size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">Tomadores Cadastrados</h3>
        </div>

        {owners.length === 0 ? (
          <p className="text-sm text-gray-400">
            Nenhum tomador cadastrado ainda. A conta de um tomador é criada a partir da tela de um
            projeto, em "Cadastro da Empresa e Liberação de Acesso do Tomador".
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Empresa</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Responsável</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Email</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">CNPJ / CPF</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Projeto</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Documentos</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {owners.map((owner) => (
                  <tr key={owner.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-3 font-medium text-gray-700">
                      {owner.companyName || "—"}
                    </td>
                    <td className="py-2 px-3 text-gray-600">{owner.name}</td>
                    <td className="py-2 px-3 text-gray-600">{owner.email}</td>
                    <td className="py-2 px-3 text-gray-600">{owner.cpfCnpj || "—"}</td>
                    <td className="py-2 px-3">
                      {owner.projects.length === 0 ? (
                        <span className="text-gray-400">—</span>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          {owner.projects.map((p) => (
                            <Link
                              key={p.id}
                              href={`/admin/projetos/${p.id}`}
                              className="text-emerald-600 hover:underline"
                            >
                              {p.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center text-gray-600">{owner.documentCount}</td>
                    <td className="py-2 px-3 text-center">
                      {owner.approved ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                          <ShieldCheck size={12} /> Aprovado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 px-2 py-1 rounded-full">
                          <ShieldAlert size={12} /> Pendente
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
