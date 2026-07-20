"use client";

import { useState } from "react";
import { formatBRL } from "@/lib/calculations";
import {
  ChevronDown,
  FileText,
  CheckCircle2,
  XCircle,
  FolderOpen,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSimulationStatus } from "@/lib/actions-simulations";
import { getActionError } from "@/lib/safe-action-client";
import { StatusBadge } from "@/components/StatusBadge";

interface SavedSimulation {
  id: string;
  name: string;
  status: string;
  investorStatus?: string | null;
  ownerStatus?: string | null;
  owner?: { id: string; name: string } | null;
  inputs: any;
  results: any[];
  description: string | null;
  riskNotes: string | null;
  expectedMonths: number | null;
  minInvestment: number | null;
  createdAt: Date | string;
}

export function SimulationProposals({
  simulations = [],
  companyName,
}: {
  simulations?: SavedSimulation[];
  companyName?: string;
}) {
  const router = useRouter();
  const [expandedSimIds, setExpandedSimIds] = useState<Set<string>>(new Set());
  const [decidingId, setDecidingId] = useState<string | null>(null);

  function toggleSim(id: string) {
    setExpandedSimIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleDecision(id: string, status: "ACEITA" | "RECUSADA") {
    setDecidingId(id);
    const res = await updateSimulationStatus({ id, status });
    setDecidingId(null);
    const error = getActionError(res);
    if (error) {
      toast.error(error);
    } else {
      const waitingForOtherSide = res?.data?.data?.waitingForOtherSide;
      if (status === "RECUSADA") {
        toast.success("Proposta recusada.");
      } else if (waitingForOtherSide) {
        toast.success("Você aceitou a proposta! Aguardando o aceite do tomador para o projeto ser criado.");
      } else {
        toast.success("Proposta aceita! O projeto foi criado e adicionado à sua conta.");
      }
      router.refresh();
    }
  }

  function handlePrintSimulation(sim: SavedSimulation) {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const totals = {
      capital: sim.results[sim.results.length - 1]?.nextCapital ?? 0,
      maxUnits: sim.results.reduce((s, r) => s + r.maxUnits, 0),
      totalImportCost: sim.results.reduce((s, r) => s + r.totalImportCost, 0),
      grossRevenue: sim.results.reduce((s, r) => s + r.grossRevenue, 0),
      netProfit: sim.results.reduce((s, r) => s + r.netProfit, 0),
      investorShare: sim.results.reduce((s, r) => s + r.investorShare, 0),
    };

    const htmlContent = `
      <html>
        <head>
          <title>APTRADE - Proposta de Escalamento: ${sim.name}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; }
            h1 { color: #0f172a; margin-bottom: 5px; }
            .header { border-bottom: 2px solid #F5C400; padding-bottom: 15px; margin-bottom: 25px; }
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 30px; }
            .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; background: #f8fafc; }
            .card-title { font-weight: bold; font-size: 11px; text-transform: uppercase; color: #64748b; margin-bottom: 8px; }
            .value { font-size: 18px; font-weight: bold; color: #0f172a; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th { background-color: #f1f5f9; text-align: left; padding: 10px; font-weight: bold; border-bottom: 2px solid #cbd5e1; }
            td { padding: 10px; border-bottom: 1px solid #e2e8f0; }
            .text-right { text-align: right; }
            .footer { margin-top: 40px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 15px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="margin: 0; color: #1e293b;">APTRADE</h1>
            <p style="margin: 0; font-size: 14px; color: #64748b;">Proposta de Escalamento de Lotes de Importação</p>
          </div>

          <h2>${sim.name}</h2>
          <p>${sim.description || ""}</p>

          <div class="grid">
            <div class="card">
              <div class="card-title">Capital Requerido</div>
              <div class="value">${formatBRL(sim.inputs.initialCapital)}</div>
            </div>
            <div class="card">
              <div class="card-title">Capital Final Projetado</div>
              <div class="value">${formatBRL(totals.capital)}</div>
            </div>
            <div class="card">
              <div class="card-title">Sua Fatia de Retorno Total</div>
              <div class="value">${formatBRL(totals.investorShare)}</div>
            </div>
            <div class="card">
              <div class="card-title">Margem Total Projetada</div>
              <div class="value">${formatBRL(totals.netProfit)}</div>
            </div>
          </div>

          <h3>Projeção Detalhada por Lotes</h3>
          <table>
            <thead>
              <tr>
                <th>Lote</th>
                <th class="text-right">Qtd Máx</th>
                <th class="text-right">Capital Inicial</th>
                <th class="text-right">Custo Importação</th>
                <th class="text-right">Faturamento Bruto</th>
                <th class="text-right">Lucro Líquido</th>
                <th class="text-right">Split Investidor</th>
                <th class="text-right">Próximo Capital</th>
              </tr>
            </thead>
            <tbody>
              ${sim.results.map(r => `
                <tr>
                  <td>Lote ${r.batch}</td>
                  <td class="text-right">${r.maxUnits} un</td>
                  <td class="text-right">${formatBRL(r.capital)}</td>
                  <td class="text-right">${formatBRL(r.totalImportCost)}</td>
                  <td class="text-right">${formatBRL(r.grossRevenue)}</td>
                  <td class="text-right">${formatBRL(r.netProfit)}</td>
                  <td class="text-right">${formatBRL(r.investorShare)}</td>
                  <td class="text-right">${formatBRL(r.nextCapital)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <div class="footer">
            Proposta oficial gerada em ${new Date(sim.createdAt).toLocaleDateString("pt-BR")} · ${companyName || "APTRADE Importação S.A."}
          </div>

          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }

  return (
    <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
      <div className="flex items-center gap-2 mb-2 border-b border-white/5 pb-3">
        <FolderOpen size={16} className="text-slate-400" />
        <h2 className="text-sm font-semibold text-white">Propostas de Escalamento Recebidas</h2>
      </div>

      {simulations.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">Nenhuma proposta enviada para a sua conta ainda.</p>
      ) : (
        <div className="space-y-4">
          {simulations.map((sim) => {
            const isExpanded = expandedSimIds.has(sim.id);
            const myStatus = sim.investorStatus ?? sim.status;
            const isPending = myStatus === "ENVIADA";
            const waitingForOwner = sim.status === "ENVIADA" && myStatus === "ACEITA" && sim.owner;
            return (
              <div
                key={sim.id}
                className="rounded-2xl border border-white/[0.04] bg-white/[0.015] hover:bg-white/[0.025] transition-all p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.03] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{sim.name}</h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Gerada em: {new Date(sim.createdAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={myStatus} />
                    <button
                      type="button"
                      onClick={() => toggleSim(sim.id)}
                      className="p-1 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white"
                    >
                      <ChevronDown size={16} className={`transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>

                {waitingForOwner && (
                  <p className="text-[11px] text-amber-400 bg-amber-500/5 border border-amber-500/10 rounded-lg px-3 py-2">
                    Você já aceitou esta proposta. Aguardando o aceite do tomador do projeto para iniciarmos a operação.
                  </p>
                )}

                {isExpanded && (
                  <div className="space-y-4 text-xs animate-fade-in">
                    {sim.description && (
                      <div className="p-3 rounded-xl bg-white/[0.01] border border-white/[0.04]">
                        <p className="font-bold text-slate-400 mb-1">Sobre a Oportunidade</p>
                        <p className="text-slate-300 leading-relaxed">{sim.description}</p>
                      </div>
                    )}

                    {sim.riskNotes && (
                      <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                        <p className="font-bold text-red-400 mb-1">Riscos Declarados</p>
                        <p className="text-slate-350 leading-relaxed">{sim.riskNotes}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-white/[0.01] p-4 rounded-xl border border-white/[0.04]">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Aporte Inicial</span>
                        <span className="block font-bold text-white mt-1">{formatBRL(sim.inputs.initialCapital)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Prazo Estimado</span>
                        <span className="block font-bold text-white mt-1">{sim.expectedMonths || "—"} meses</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Aporte Mínimo</span>
                        <span className="block font-bold text-white mt-1">{formatBRL(sim.minInvestment || 1000)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Split Rendimentos</span>
                        <span className="block font-bold text-[#F5C400] mt-1">{(sim.inputs.investorSplitPct * 100).toFixed(0)}% Investidor</span>
                      </div>
                                {/* Tabela de Resultados Simulados */}
                    {(() => {
                      const totals = sim.results ? {
                        maxUnits: sim.results.reduce((s: number, r: any) => s + r.maxUnits, 0),
                        totalImportCost: sim.results.reduce((s: number, r: any) => s + r.totalImportCost, 0),
                        grossRevenue: sim.results.reduce((s: number, r: any) => s + r.grossRevenue, 0),
                        netProfit: sim.results.reduce((s: number, r: any) => s + r.netProfit, 0),
                        investorShare: sim.results.reduce((s: number, r: any) => s + r.investorShare, 0),
                      } : null;

                      return (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px] border-collapse">
                            <thead>
                              <tr className="border-b border-white/10 text-slate-500 font-bold uppercase tracking-wider text-[9px]">
                                <th className="py-2.5 px-2">Lote</th>
                                <th className="py-2.5 px-2 text-right">Qtd Máx</th>
                                <th className="py-2.5 px-2 text-right">Capital Inicial</th>
                                <th className="py-2.5 px-2 text-right">Custo Import.</th>
                                <th className="py-2.5 px-2 text-right">Faturamento Bruto</th>
                                <th className="py-2.5 px-2 text-right bg-white/[0.02] text-slate-400 font-bold">Lucro Líquido</th>
                                <th className="py-2.5 px-2 text-right bg-emerald-500/5 text-emerald-400 font-bold">Fatia Investidor</th>
                                <th className="py-2.5 px-2 text-right">Próximo Capital</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.02]">
                              {sim.results.map((r: any) => (
                                <tr key={r.batch} className="hover:bg-white/[0.01] transition-colors text-slate-350">
                                  <td className="py-2 px-2 font-semibold">Lote {r.batch}</td>
                                  <td className="py-2 px-2 text-right">{r.maxUnits.toLocaleString("pt-BR")} un</td>
                                  <td className="py-2 px-2 text-right">{formatBRL(r.capital)}</td>
                                  <td className="py-2 px-2 text-right">{formatBRL(r.totalImportCost)}</td>
                                  <td className="py-2 px-2 text-right">{formatBRL(r.grossRevenue)}</td>
                                  <td className="py-2 px-2 text-right font-medium text-slate-150 bg-white/[0.01]">{formatBRL(r.netProfit)}</td>
                                  <td className="py-2 px-2 text-right text-emerald-400 font-bold bg-emerald-500/[0.02]">{formatBRL(r.investorShare)}</td>
                                  <td className="py-2 px-2 text-right font-semibold text-slate-200">{formatBRL(r.nextCapital)}</td>
                                </tr>
                              ))}
                              {totals && (
                                <tr className="border-t-2 border-white/20 bg-white/[0.03] font-bold text-slate-200">
                                  <td className="py-3 px-2">
                                    <span className="text-[10px] uppercase tracking-wider font-black text-slate-200">Total</span>
                                  </td>
                                  <td className="py-3 px-2 text-right">{totals.maxUnits.toLocaleString("pt-BR")} un</td>
                                  <td className="py-3 px-2 text-right text-slate-500">-</td>
                                  <td className="py-3 px-2 text-right text-slate-300">{formatBRL(totals.totalImportCost)}</td>
                                  <td className="py-3 px-2 text-right text-slate-300">{formatBRL(totals.grossRevenue)}</td>
                                  <td className="py-3 px-2 text-right text-white font-black bg-white/[0.05]">{formatBRL(totals.netProfit)}</td>
                                  <td className="py-3 px-2 text-right text-emerald-350 font-black bg-emerald-500/[0.05]">{formatBRL(totals.investorShare)}</td>
                                  <td className="py-3 px-2 text-right text-slate-500">-</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}             </div>

                    {/* Ações da Proposta */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.04]">
                      <button
                        type="button"
                        onClick={() => handlePrintSimulation(sim)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 hover:border-white text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                      >
                        <FileText size={12} />
                        Imprimir / Salvar PDF
                      </button>

                      {isPending && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecision(sim.id, "ACEITA")}
                            disabled={decidingId === sim.id}
                            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-black border border-emerald-500/20 rounded-lg font-bold transition-all disabled:opacity-40"
                          >
                            <CheckCircle2 size={13} />
                            Aceitar Proposta
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(sim.id, "RECUSADA")}
                            disabled={decidingId === sim.id}
                            className="flex items-center gap-1.5 px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/20 rounded-lg font-bold transition-all disabled:opacity-40"
                          >
                            <XCircle size={13} />
                            Recusar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
