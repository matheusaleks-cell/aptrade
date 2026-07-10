import { getMyOwnedProject } from "@/lib/actions-project-owner";
import { formatBRL } from "@/lib/calculations";
import { StatusBadge } from "@/components/StatusBadge";
import { FileText, TrendingUp } from "lucide-react";

export default async function TomadorExtratoPage() {
  const res = await getMyOwnedProject();
  const project = "data" in res && res.data ? res.data : null;

  const entries = (project?.operations ?? []).flatMap((op) =>
    op.cycles.map((cycle) => ({
      id: cycle.id,
      operationCode: op.operationCode,
      cycleNumber: cycle.cycleNumber,
      date: cycle.updatedAt,
      grossRevenue: cycle.grossRevenue,
      companyShare: cycle.companyShare,
      status: cycle.status,
    }))
  );

  entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalRecebido = entries
    .filter((e) => e.status === "COMPLETED")
    .reduce((sum, e) => sum + e.companyShare, 0);

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Extrato</h1>
        <p className="text-sm text-slate-400 mt-1">
          Sua fatia dos ciclos de venda do projeto
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-gradient-to-br from-[#0c1322]/80 to-[#060813]/90">
        <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
          <TrendingUp size={14} className="text-[#F5C400]" /> Total Recebido (ciclos finalizados)
        </div>
        <p className="text-2xl font-black text-white">{formatBRL(totalRecebido)}</p>
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center gap-2 mb-4">
          <FileText size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Lançamentos por Ciclo</h2>
        </div>

        {entries.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">Nenhum ciclo registrado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/[0.04] text-slate-500">
                  <th className="text-left py-2 px-2 font-medium">Data</th>
                  <th className="text-left py-2 px-2 font-medium">Operação</th>
                  <th className="text-left py-2 px-2 font-medium">Ciclo</th>
                  <th className="text-right py-2 px-2 font-medium">Faturamento Bruto</th>
                  <th className="text-right py-2 px-2 font-medium">Sua Fatia</th>
                  <th className="text-center py-2 px-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-white/[0.015] hover:bg-white/[0.005]">
                    <td className="py-2.5 px-2 text-slate-400">
                      {new Date(e.date).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-2.5 px-2 text-slate-300 font-semibold">{e.operationCode}</td>
                    <td className="py-2.5 px-2 text-slate-300">Ciclo {e.cycleNumber}</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{formatBRL(e.grossRevenue)}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-[#F5C400]">
                      {formatBRL(e.companyShare)}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <StatusBadge status={e.status} />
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
