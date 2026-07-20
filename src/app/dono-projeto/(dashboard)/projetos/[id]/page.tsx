import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMyOperationDetailTomador } from "@/lib/actions-project-owner";
import { getProjectTimeline } from "@/lib/actions-timeline";
import { formatBRL, calcNationalization } from "@/lib/calculations";
import Link from "next/link";
import { ArrowLeft, Package, FileText, Clock, Ship, FileDown } from "lucide-react";
import { CargoPipeline } from "@/components/CargoPipeline";
import { StatusBadge } from "@/components/StatusBadge";
import { ProjectTimeline } from "@/components/ProjectTimeline";
import { PaymentRequestsList } from "@/components/PaymentRequestsList";
import { prisma } from "@/lib/prisma";

export default async function TomadorOperationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const res = await getMyOperationDetailTomador(id);

  if ("error" in res || !res.data) {
    redirect("/dono-projeto/projetos");
  }

  const operation = res.data;
  const estimated = operation.importCosts.find((c) => !c.isActual);
  const actual = operation.importCosts.find((c) => c.isActual);

  const estimatedCalc = estimated
    ? calcNationalization({
        fobValue: estimated.fobValue,
        freight: estimated.freight,
        insurance: estimated.insurance,
        quantity: estimated.quantity,
        exchangeRate: estimated.exchangeRate,
        iiRate: estimated.iiRate,
        pisRate: estimated.pisRate,
        cofinsRate: estimated.cofinsRate,
        icmsRate: estimated.icmsRate,
        icmsFactor: estimated.icmsFactor,
        siscomexFixed: estimated.siscomexFixed,
        customsOpCost: estimated.customsOpCost,
        salesTaxRate: estimated.salesTaxRate,
        opExRate: estimated.opExRate,
      })
    : null;

  const actualCalc = actual
    ? calcNationalization({
        fobValue: actual.fobValue,
        freight: actual.freight,
        insurance: actual.insurance,
        quantity: actual.quantity,
        exchangeRate: actual.exchangeRate,
        iiRate: actual.iiRate,
        pisRate: actual.pisRate,
        cofinsRate: actual.cofinsRate,
        icmsRate: actual.icmsRate,
        icmsFactor: actual.icmsFactor,
        siscomexFixed: actual.siscomexFixed,
        customsOpCost: actual.customsOpCost,
        salesTaxRate: actual.salesTaxRate,
        opExRate: actual.opExRate,
      })
    : null;

  // Busca documentos específicos da operação
  const operationDocuments = await prisma.document.findMany({
    where: { operationId: id },
    orderBy: { createdAt: "desc" },
  });

  const timelineRes = await getProjectTimeline(operation.project.id);
  const timelineEvents = "data" in timelineRes && timelineRes.data ? timelineRes.data : [];

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-fade-in-up">
      {/* Cabeçalho */}
      <div className="flex items-center gap-4">
        <Link
          href="/dono-projeto/projetos"
          className="p-2.5 bg-white/5 border border-white/10 hover:border-[#F5C400]/40 text-slate-200 hover:text-white rounded-xl transition-all duration-300 flex items-center justify-center cursor-pointer shadow-lg"
        >
          <ArrowLeft size={16} className="text-slate-400" />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            {operation.operationCode}
          </h1>
          <p className="text-xs text-slate-450 mt-0.5">{operation.project.name}</p>
        </div>
        <div className="ml-auto">
          <StatusBadge status={operation.status} />
        </div>
      </div>

      {/* Cobranças */}
      <PaymentRequestsList operationId={operation.id} />

      {/* Linha do Tempo do Projeto */}
      <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
        <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
          <Clock size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Linha do Tempo do Projeto</h2>
        </div>
        <ProjectTimeline projectId={operation.project.id} events={timelineEvents} />
      </div>

      {/* Passo a Passo da Carga */}
      <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
        <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
          <Ship size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Acompanhamento Logístico</h2>
        </div>
        <CargoPipeline lots={operation.importLots} />
      </div>

      {/* Timeline de Ciclos */}
      <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
        <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
          <Clock size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Timeline de Ciclos e Faturamento</h2>
        </div>
        {operation.cycles.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">Nenhum ciclo de vendas registrado ainda.</p>
        ) : (
          <div className="space-y-4">
            {operation.cycles.map((cycle) => (
              <div key={cycle.id} className="border border-white/[0.03] bg-white/[0.01] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4 border-b border-white/[0.03] pb-2">
                  <h3 className="text-sm font-bold text-white">Ciclo {cycle.cycleNumber}</h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      cycle.status === "COMPLETED"
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "bg-amber-500/10 text-amber-400"
                    }`}
                  >
                    {cycle.status === "COMPLETED" ? "Finalizado" : "Ativo"}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Qtd. Vendida</p>
                    <p className="font-bold text-white mt-1 text-sm">{cycle.quantity} un.</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Faturamento Bruto</p>
                    <p className="font-bold text-white mt-1 text-sm">{formatBRL(cycle.grossRevenue)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Sua Fatia (Tomador)</p>
                    <p className="font-extrabold text-[#F5C400] mt-1 text-sm">{formatBRL(cycle.companyShare)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Fatia do Investidor</p>
                    <p className="font-bold text-white mt-1 text-sm">{formatBRL(cycle.investorShare)}</p>
                  </div>
                </div>
                {cycle.sales.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-white/[0.03]">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Vendas do Ciclo</p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.03] text-slate-500">
                            <th className="text-left py-1.5 font-medium">Comprador</th>
                            <th className="text-right py-1.5 font-medium">Qtd</th>
                            <th className="text-right py-1.5 font-medium">Total</th>
                            <th className="text-right py-1.5 font-medium">Data</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cycle.sales.map((sale) => (
                            <tr key={sale.id} className="border-b border-white/[0.01]">
                              <td className="py-1.5 text-slate-300 font-semibold">{sale.buyerName}</td>
                              <td className="text-right py-1.5 text-slate-400">{sale.quantity}</td>
                              <td className="text-right py-1.5 font-bold text-white">{formatBRL(sale.totalValue)}</td>
                              <td className="text-right py-1.5 text-slate-500">
                                {new Date(sale.saleDate).toLocaleDateString("pt-BR")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Previsto vs Realizado */}
      <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
        <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
          <Package size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Processo de Importação — Previsto vs. Realizado</h2>
        </div>
        {!estimatedCalc && !actualCalc ? (
          <p className="text-sm text-slate-500 py-2 text-center">Custos de importação não registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/[0.04] text-slate-500">
                  <th className="text-left py-2 px-2 font-medium">Item</th>
                  <th className="text-right py-2 px-2 font-medium">Previsto</th>
                  <th className="text-right py-2 px-2 font-medium">Realizado</th>
                  <th className="text-right py-2 px-2 font-medium">Variação</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "Valor Aduaneiro", est: estimatedCalc?.valorAduaneiro, act: actualCalc?.valorAduaneiro },
                  { label: "Imposto de Importação", est: estimatedCalc?.impostoImportacao, act: actualCalc?.impostoImportacao },
                  { label: "PIS", est: estimatedCalc?.pis, act: actualCalc?.pis },
                  { label: "COFINS", est: estimatedCalc?.cofins, act: actualCalc?.cofins },
                  { label: "ICMS", est: estimatedCalc?.icms, act: actualCalc?.icms },
                  { label: "Custo Total", est: estimatedCalc?.custoTotal, act: actualCalc?.custoTotal },
                  { label: "Custo Unitário", est: estimatedCalc?.custoUnitario, act: actualCalc?.custoUnitario },
                ].map((row) => {
                  const diff =
                    row.est && row.act
                      ? ((row.act - row.est) / row.est) * 100
                      : null;
                  return (
                    <tr key={row.label} className="border-b border-white/[0.015] hover:bg-white/[0.005]">
                      <td className="py-2 px-2 text-slate-300 font-semibold">{row.label}</td>
                      <td className="py-2 px-2 text-right text-slate-400">{row.est != null ? formatBRL(row.est) : "—"}</td>
                      <td className="py-2 px-2 text-right text-white font-bold">{row.act != null ? formatBRL(row.act) : "—"}</td>
                      <td
                        className={`py-2 px-2 text-right font-extrabold ${
                          diff && diff > 0
                            ? "text-red-400"
                            : diff && diff < 0
                            ? "text-emerald-400"
                            : "text-slate-500"
                        }`}
                      >
                        {diff != null ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Documentos da Operação */}
      {operationDocuments.length > 0 && (
        <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
          <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
            <FileText size={14} className="text-slate-400" />
            <h2 className="text-sm font-semibold text-white">Documentos e Invoices da Operação</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {operationDocuments.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between p-4 rounded-2xl border border-white/[0.03] bg-white/[0.015] hover:bg-white/[0.025] transition-all"
              >
                <div className="min-w-0 flex-1 pr-3">
                  <p className="text-xs font-bold text-slate-200 truncate">{doc.name}</p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Categoria: {doc.category} · Tipo: {doc.type}
                  </p>
                </div>
                {doc.base64Data && (
                  <a
                    href={doc.base64Data}
                    download={doc.name}
                    className="p-2 hover:bg-white/5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                    title="Baixar Documento"
                  >
                    <FileDown size={16} />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
