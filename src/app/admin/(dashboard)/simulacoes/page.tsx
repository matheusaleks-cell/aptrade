import Link from "next/link";
import { FolderOpen, Plus } from "lucide-react";
import { getSimulations } from "@/lib/actions-simulations";
import { formatBRL } from "@/lib/calculations";
import { SimulationActions, SimulationStatusBadge } from "./SimulationActions";

export default async function SimulacoesPage() {
  const res = await getSimulations();
  const simulations = "data" in res && res.data ? res.data : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Simulações</h1>
          <p className="text-sm text-gray-500 mt-1">
            Todas as simulações salvas. Abra uma para ver os detalhes, editar, aprovar ou reprovar.
          </p>
        </div>
        <Link
          href="/admin/simulador"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
        >
          <Plus size={15} />
          Nova simulação
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {simulations.length === 0 ? (
          <div className="p-10 text-center">
            <FolderOpen size={28} className="mx-auto text-gray-300" />
            <p className="mt-3 text-sm text-gray-500">Nenhuma simulação salva ainda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Partes</th>
                  <th className="py-3 px-4 text-right">Capital</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Criada em</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {simulations.map((sim) => {
                  const hasParties = !!(sim.owner || sim.investor || sim.lead);
                  const category = (sim.inputs as { productCategory?: string }).productCategory;
                  return (
                    <tr key={sim.id} className="hover:bg-gray-50/70">
                      <td className="py-3 px-4">
                        <Link href={`/admin/simulacoes/${sim.id}`} className="font-semibold text-gray-900 hover:text-emerald-700 hover:underline">
                          {sim.name}
                        </Link>
                        {category && <p className="text-xs text-gray-400">{category}</p>}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {sim.lead ? (
                          <span>CRM: {sim.lead.name}</span>
                        ) : hasParties ? (
                          <div className="space-y-0.5">
                            {sim.owner && <p><span className="text-gray-400">Tomador:</span> {sim.owner.name}</p>}
                            {sim.investor && <p><span className="text-gray-400">Investidor:</span> {sim.investor.name}</p>}
                          </div>
                        ) : (
                          <span className="text-gray-400">Só simulação</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-gray-800">{formatBRL(sim.inputs.initialCapital ?? 0)}</td>
                      <td className="py-3 px-4 text-center">
                        <SimulationStatusBadge status={sim.status} hasParties={hasParties} />
                      </td>
                      <td className="py-3 px-4 text-gray-500">{new Date(sim.createdAt).toLocaleDateString("pt-BR")}</td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/admin/simulacoes/${sim.id}`}
                            className="inline-flex items-center px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            Abrir
                          </Link>
                          <SimulationActions id={sim.id} name={sim.name} status={sim.status} projectId={sim.project?.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
