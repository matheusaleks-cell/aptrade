"use client";

import { useState, useMemo } from "react";
import { calcFixedReturn, formatBRL } from "@/lib/calculations";
import {
  Calculator,
  TrendingUp,
  Percent,
  DollarSign,
  Clock,
  ArrowRight,
  ChevronDown,
  FileText,
  CheckCircle2,
  XCircle,
  FolderOpen,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSimulationStatus } from "@/lib/actions-simulations";
import { StatusBadge } from "@/components/StatusBadge";

interface SavedSimulation {
  id: string;
  name: string;
  status: string;
  inputs: any;
  results: any[];
  description: string | null;
  riskNotes: string | null;
  expectedMonths: number | null;
  minInvestment: number | null;
  createdAt: Date | string;
}

export function SimuladorClient({ simulations = [] }: { simulations?: SavedSimulation[] }) {
  const router = useRouter();
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("2.5");
  const [months, setMonths] = useState("6");
  const [expandedSimIds, setExpandedSimIds] = useState<Set<string>>(new Set());
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const numPrincipal = parseFloat(principal.replace(/\D/g, "")) / 100 || 0;
  const numRate = parseFloat(rate) / 100 || 0;
  const numMonths = parseInt(months) || 6;
  const days = numMonths * 30;

  const result = useMemo(() => {
    if (numPrincipal <= 0 || numRate <= 0) return null;
    return calcFixedReturn({ principal: numPrincipal, fixedRateMonthly: numRate, days });
  }, [numPrincipal, numRate, days]);

  const chartData = useMemo(() => {
    if (numPrincipal <= 0 || numRate <= 0) return [];
    const points = [];
    for (let m = 0; m <= numMonths; m++) {
      const d = m * 30;
      const res = calcFixedReturn({ principal: numPrincipal, fixedRateMonthly: numRate, days: d });
      points.push({
        label: `Mês ${m}`,
        capital: numPrincipal + res.netReturn,
        bruto: numPrincipal + res.grossReturn,
      });
    }
    return points;
  }, [numPrincipal, numRate, numMonths]);

  const roi = result && numPrincipal > 0 ? ((result.netReturn / numPrincipal) * 100).toFixed(2) : "0.00";

  const handlePrincipalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setPrincipal("");
      return;
    }
    const val = parseInt(raw) / 100;
    setPrincipal(val.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };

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
    const res = await updateSimulationStatus(id, status);
    setDecidingId(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        status === "ACEITA"
          ? "Proposta aceita! O projeto foi criado e adicionado ao seu portfólio."
          : "Proposta recusada."
      );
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
            Proposta oficial gerada em ${new Date(sim.createdAt).toLocaleDateString("pt-BR")} · APTRADE Importação S.A.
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
    <div className="space-y-8">
      {/* Bloco do Simulador Manual */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl animate-fade-in-up">
            <div className="flex items-center gap-2 mb-5 border-b border-white/5 pb-3">
              <Calculator size={14} className="text-[#F5C400]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">Parâmetros Manual</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Valor do Aporte (R$)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">R$</span>
                  <input
                    type="text"
                    value={principal}
                    onChange={handlePrincipalChange}
                    placeholder="10.000,00"
                    className="w-full pl-11 pr-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white text-lg font-bold focus:outline-none focus:border-[#F5C400]/50 focus:ring-1 focus:ring-[#F5C400]/20 transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Taxa Mensal Estimada (%)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="15"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    className="w-full px-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white font-bold focus:outline-none focus:border-[#F5C400]/50 focus:ring-1 focus:ring-[#F5C400]/20 transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Prazo (meses)</label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="36"
                    value={months}
                    onChange={(e) => setMonths(e.target.value)}
                    className="w-full px-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white font-bold focus:outline-none focus:border-[#F5C400]/50 focus:ring-1 focus:ring-[#F5C400]/20 transition-all"
                  />
                  <Clock size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="pt-2">
                <div className="flex gap-2">
                  {[5000, 10000, 20000, 50000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setPrincipal(v.toLocaleString("pt-BR", { minimumFractionDigits: 2 }))}
                      className="flex-1 text-[10px] font-bold py-2 bg-white/[0.02] border border-white/[0.06] hover:border-[#F5C400]/30 text-slate-400 hover:text-[#F5C400] rounded-lg transition-all cursor-pointer"
                    >
                      {(v / 1000).toFixed(0)}k
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {result && numPrincipal > 0 && (
            <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl animate-fade-in-up delay-100">
              <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3">
                <TrendingUp size={14} className="text-emerald-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">Projeção de Retorno</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-white/[0.015] border border-white/[0.04] rounded-xl">
                  <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-widest">Retorno Bruto</span>
                  <span className="block text-sm font-bold text-white mt-1">{formatBRL(result.grossReturn)}</span>
                </div>
                <div className="p-3 bg-white/[0.015] border border-white/[0.04] rounded-xl">
                  <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-widest">IR ({(result.irRate * 100).toFixed(1)}%)</span>
                  <span className="block text-sm font-bold text-red-400 mt-1">- {formatBRL(result.irAmount)}</span>
                </div>
                <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                  <span className="block text-[9px] text-emerald-500 font-bold uppercase tracking-widest">Retorno Líquido</span>
                  <span className="block text-lg font-black text-emerald-400 mt-1">{formatBRL(result.netReturn)}</span>
                </div>
                <div className="p-3 bg-[#F5C400]/5 border border-[#F5C400]/20 rounded-xl">
                  <span className="block text-[9px] text-[#F5C400] font-bold uppercase tracking-widest">ROI Líquido</span>
                  <span className="block text-lg font-black text-[#F5C400] mt-1">{roi}%</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 animate-fade-in-up delay-200">
          <div className="bg-white dark:glass-card-fintech rounded-[28px] border border-gray-200 dark:border-white/[0.03] p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-5 border-b border-white/5 pb-3">
              <DollarSign size={14} className="text-[#F5C400]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">Evolução do Capital</h2>
            </div>

            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={380}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="simGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="simGradient2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F5C400" stopOpacity={0.15} />
                      <stop offset="100%" stopColor="#F5C400" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0C1322", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", fontSize: "12px" }}
                    labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                    formatter={(value, name) => [
                      formatBRL(Number(value)),
                      name === "capital" ? "Líquido" : "Bruto",
                    ]}
                  />
                  <Area type="monotone" dataKey="bruto" stroke="#F5C400" strokeWidth={1} fill="url(#simGradient2)" dot={false} />
                  <Area type="monotone" dataKey="capital" stroke="#10b981" strokeWidth={2} fill="url(#simGradient)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[380px]">
                <p className="text-sm text-slate-500">Preencha os parâmetros para visualizar a projeção.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Seção de Simulações Recebidas da APTRADE */}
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
              const isPending = sim.status === "ENVIADA";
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
                      <StatusBadge status={sim.status} />
                      <button
                        type="button"
                        onClick={() => toggleSim(sim.id)}
                        className="p-1 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white"
                      >
                        <ChevronDown size={16} className={`transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} />
                      </button>
                    </div>
                  </div>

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
                      </div>

                      {/* Tabela de Resultados Simulados */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead>
                            <tr className="border-b border-white/5 text-slate-500">
                              <th className="py-2">Lote</th>
                              <th className="py-2 text-right">Qtd Máx</th>
                              <th className="py-2 text-right">Capital Inicial</th>
                              <th className="py-2 text-right">Custo Import.</th>
                              <th className="py-2 text-right">Faturamento Bruto</th>
                              <th className="py-2 text-right">Lucro Líquido</th>
                              <th className="py-2 text-right">Fatia Investidor</th>
                              <th className="py-2 text-right">Próximo Capital</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sim.results.map((r: any) => (
                              <tr key={r.batch} className="border-b border-white/[0.01] text-slate-350">
                                <td className="py-2 font-semibold">Lote {r.batch}</td>
                                <td className="py-2 text-right">{r.maxUnits.toLocaleString("pt-BR")} un</td>
                                <td className="py-2 text-right">{formatBRL(r.capital)}</td>
                                <td className="py-2 text-right">{formatBRL(r.totalImportCost)}</td>
                                <td className="py-2 text-right">{formatBRL(r.grossRevenue)}</td>
                                <td className="py-2 text-right">{formatBRL(r.netProfit)}</td>
                                <td className="py-2 text-right text-emerald-400 font-bold">{formatBRL(r.investorShare)}</td>
                                <td className="py-2 text-right font-semibold text-slate-200">{formatBRL(r.nextCapital)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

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
    </div>
  );
}
