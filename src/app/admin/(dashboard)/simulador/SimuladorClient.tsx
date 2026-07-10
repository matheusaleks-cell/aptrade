"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { projectFutureBatches, formatBRL } from "@/lib/calculations";
import type { SimulatorInputs, BatchProjection } from "@/lib/calculations";
import { saveSimulation, updateSimulationStatus } from "@/lib/actions-simulations";
import { StatusBadge } from "@/components/StatusBadge";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { PercentInput } from "@/components/inputs/PercentInput";
import { Calculator, Play, TrendingUp, Save, CheckCircle2, XCircle, FolderOpen, FileText } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const defaultInputs: SimulatorInputs = {
  initialCapital: 50000,
  fobUnitUSD: 15,
  freightUnitUSD: 3,
  exchangeRate: 5.5,
  salePricePerUnit: 250,
  iiRate: 0.16,
  pisRate: 0.0211,
  cofinsRate: 0.0965,
  icmsFactor: 0.82,
  icmsRate: 0.18,
  siscomexFixed: 154.23,
  custoOpFixed: 1500,
  salesTaxRate: 0.08,
  opExRate: 0.15,
  investorSplitPct: 0.5,
  numBatches: 7,
};

type FieldKind = "currency-brl" | "currency-usd" | "percent-fraction" | "number";

const inputFields: { key: keyof SimulatorInputs; label: string; step?: string; kind: FieldKind }[] = [
  { key: "initialCapital", label: "Capital Inicial (R$)", kind: "currency-brl" },
  { key: "fobUnitUSD", label: "FOB Unitario (USD)", kind: "currency-usd" },
  { key: "freightUnitUSD", label: "Frete Unitario (USD)", kind: "currency-usd" },
  { key: "exchangeRate", label: "Taxa de Cambio (BRL/USD)", step: "0.01", kind: "number" },
  { key: "salePricePerUnit", label: "Preco de Venda Unitario (R$)", kind: "currency-brl" },
  { key: "iiRate", label: "Aliquota II", kind: "percent-fraction" },
  { key: "pisRate", label: "Aliquota PIS", kind: "percent-fraction" },
  { key: "cofinsRate", label: "Aliquota COFINS", kind: "percent-fraction" },
  { key: "icmsFactor", label: "Fator ICMS", step: "0.01", kind: "number" },
  { key: "icmsRate", label: "Aliquota ICMS", kind: "percent-fraction" },
  { key: "siscomexFixed", label: "SISCOMEX Fixo (R$)", kind: "currency-brl" },
  { key: "custoOpFixed", label: "Custo Operacional Fixo (R$)", kind: "currency-brl" },
  { key: "salesTaxRate", label: "Imposto s/ Vendas", kind: "percent-fraction" },
  { key: "opExRate", label: "OpEx Rate", kind: "percent-fraction" },
  { key: "investorSplitPct", label: "Split Investidor", kind: "percent-fraction" },
  { key: "numBatches", label: "Numero de Lotes", step: "1", kind: "number" },
];

interface LeadOption {
  id: string;
  name: string;
}

interface UserOption {
  id: string;
  name: string;
  role: string;
  email: string;
}

interface SavedSimulation {
  id: string;
  name: string;
  status: string;
  lead: { id: string; name: string } | null;
  user: { id: string; name: string; role: string } | null;
  project: { id: string; name: string } | null;
  inputs: SimulatorInputs;
  results: BatchProjection[];
  createdAt: string | Date;
}

export function SimuladorClient({
  leadOptions,
  savedSimulations,
  userOptions,
}: {
  leadOptions: LeadOption[];
  savedSimulations: SavedSimulation[];
  userOptions: UserOption[];
}) {
  const router = useRouter();
  const [inputs, setInputs] = useState<SimulatorInputs>(defaultInputs);
  const [results, setResults] = useState<BatchProjection[] | null>(null);
  const [simulationName, setSimulationName] = useState("");
  const [leadId, setLeadId] = useState("");
  const [userId, setUserId] = useState("");
  const [description, setDescription] = useState("");
  const [riskNotes, setRiskNotes] = useState("");
  const [expectedMonths, setExpectedMonths] = useState(6);
  const [minInvestment, setMinInvestment] = useState(1000);
  const [saving, setSaving] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  function handleChange(key: keyof SimulatorInputs, value: string) {
    setInputs((prev) => ({ ...prev, [key]: parseFloat(value) || 0 }));
  }

  function handleSimulate() {
    const projections = projectFutureBatches(inputs);
    setResults(projections);
  }

  function handlePrint() {
    if (!results) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    
    const htmlContent = `
      <html>
        <head>
          <title>APTRADE - Relatório de Simulação: ${simulationName || "Simulação"}</title>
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
            <p style="margin: 0; font-size: 14px; color: #64748b;">Relatório de Simulação - Escalamento de Lotes</p>
          </div>
          
          <h2>${simulationName || "Simulação de Lotes"}</h2>
          <div class="grid">
            <div class="card">
              <div class="card-title">Capital Inicial</div>
              <div class="value">${formatBRL(inputs.initialCapital)}</div>
            </div>
            <div class="card">
              <div class="card-title">Capital Final Projetado</div>
              <div class="value">${formatBRL(totals?.capital ?? 0)}</div>
            </div>
            <div class="card">
              <div class="card-title">Margem Total Projetada</div>
              <div class="value">${formatBRL(totals?.netProfit ?? 0)}</div>
            </div>
            <div class="card">
              <div class="card-title">Fatia Investidor Total</div>
              <div class="value">${formatBRL(totals?.investorShare ?? 0)}</div>
            </div>
          </div>

          <h3>Parâmetros Simulados</h3>
          <div class="grid" style="grid-template-columns: repeat(4, 1fr); font-size: 12px; gap: 10px;">
            ${inputFields.map(f => `
              <div>
                <strong style="color: #64748b;">${f.label}:</strong><br/>
                ${f.kind === "currency-brl" ? formatBRL(inputs[f.key] as number) : inputs[f.key]}
              </div>
            `).join("")}
          </div>

          <h3>Projeção de Lotes</h3>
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
                <th class="text-right">Split Tomador</th>
                <th class="text-right">Próximo Capital</th>
              </tr>
            </thead>
            <tbody>
              ${results?.map(r => `
                <tr>
                  <td>Lote ${r.batch}</td>
                  <td class="text-right">${r.maxUnits} un</td>
                  <td class="text-right">${formatBRL(r.capital)}</td>
                  <td class="text-right">${formatBRL(r.totalImportCost)}</td>
                  <td class="text-right">${formatBRL(r.grossRevenue)}</td>
                  <td class="text-right">${formatBRL(r.netProfit)}</td>
                  <td class="text-right">${formatBRL(r.investorShare)}</td>
                  <td class="text-right">${formatBRL(r.companyShare)}</td>
                  <td class="text-right">${formatBRL(r.nextCapital)}</td>
                </tr>
              `).join("") || ""}
            </tbody>
          </table>
          
          <div class="footer">
            Relatório gerado em ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")} · APTRADE Importação S.A.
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

  async function handleSave() {
    if (!results) return;
    if (!simulationName.trim()) {
      toast.error("Informe um nome para a simulacao.");
      return;
    }
    setSaving(true);
    const res = await saveSimulation({
      name: simulationName.trim(),
      leadId: leadId || undefined,
      userId: userId || undefined,
      inputs,
      results,
      description: description.trim() || undefined,
      riskNotes: riskNotes.trim() || undefined,
      expectedMonths,
      minInvestment,
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Simulacao registrada e associada com sucesso!");
      setSimulationName("");
      setLeadId("");
      setUserId("");
      setDescription("");
      setRiskNotes("");
      setExpectedMonths(6);
      setMinInvestment(1000);
      router.refresh();
    }
  }

  async function handleDecision(id: string, status: "ACEITA" | "RECUSADA") {
    setDecidingId(id);
    const res = await updateSimulationStatus(id, status);
    setDecidingId(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        status === "ACEITA" ? "Simulacao aceita! Projeto criado." : "Simulacao marcada como recusada."
      );
      router.refresh();
    }
  }

  // Cumulative chart data
  const chartData = results
    ? results.map((r, i) => {
        const cumulativeInvestor = results
          .slice(0, i + 1)
          .reduce((sum, b) => sum + b.investorShare, 0);
        return {
          name: `Lote ${r.batch}`,
          acumulado: cumulativeInvestor,
        };
      })
    : [];

  // Summary totals
  const totals = results
    ? {
        capital: results[results.length - 1]?.nextCapital ?? 0,
        maxUnits: results.reduce((s, r) => s + r.maxUnits, 0),
        totalImportCost: results.reduce((s, r) => s + r.totalImportCost, 0),
        grossRevenue: results.reduce((s, r) => s + r.grossRevenue, 0),
        salesTax: results.reduce((s, r) => s + r.salesTax, 0),
        opExpenses: results.reduce((s, r) => s + r.opExpenses, 0),
        netProfit: results.reduce((s, r) => s + r.netProfit, 0),
        investorShare: results.reduce((s, r) => s + r.investorShare, 0),
        companyShare: results.reduce((s, r) => s + r.companyShare, 0),
      }
    : null;

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Simulador de Escalamento de Lotes</h1>
        <p className="text-sm text-gray-500 mt-1">
          Projete o crescimento do capital ao longo de multiplos lotes de importacao
        </p>
      </div>

      {/* Input Form */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Calculator size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">Parametros da Simulacao</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {inputFields.map((field) => (
            <div key={field.key}>
              <label className={labelClass}>{field.label}</label>
              {field.kind === "currency-brl" || field.kind === "currency-usd" ? (
                <CurrencyInput
                  currency={field.kind === "currency-usd" ? "USD" : "BRL"}
                  value={inputs[field.key]}
                  onChange={(v) => setInputs((prev) => ({ ...prev, [field.key]: v }))}
                  className={inputClass}
                />
              ) : field.kind === "percent-fraction" ? (
                <PercentInput
                  scale="fraction"
                  value={inputs[field.key]}
                  onChange={(v) => setInputs((prev) => ({ ...prev, [field.key]: v }))}
                  className={inputClass}
                />
              ) : (
                <input
                  type="number"
                  step={field.step || "1"}
                  value={inputs[field.key]}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                  className={inputClass}
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 mt-4">
          {results && (
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-750 rounded-lg text-sm font-medium transition-colors"
            >
              <FileText size={14} />
              Gerar PDF / Imprimir
            </button>
          )}
          <button
            onClick={handleSimulate}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            <Play size={14} />
            Simular
          </button>
        </div>
      </div>

      {/* Results Table */}
      {results && results.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} className="text-gray-500" />
            <h3 className="text-sm font-semibold text-gray-700">Resultado da Simulacao</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-2 font-medium text-gray-500">Lote#</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Capital</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Qtd Max</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Custo Import</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Receita Bruta</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Impostos</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">OpEx</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Lucro Liq</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Investidor</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">Empresa</th>
                  <th className="text-right py-2 px-2 font-medium text-gray-500">ROI%</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.batch} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-2 font-medium text-gray-700">{r.batch}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{formatBRL(r.capital)}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{r.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{formatBRL(r.totalImportCost)}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{formatBRL(r.grossRevenue)}</td>
                    <td className="py-2 px-2 text-right text-red-500">{formatBRL(r.salesTax)}</td>
                    <td className="py-2 px-2 text-right text-amber-600">{formatBRL(r.opExpenses)}</td>
                    <td className="py-2 px-2 text-right font-medium text-gray-800">{formatBRL(r.netProfit)}</td>
                    <td className="py-2 px-2 text-right text-emerald-600 font-medium">{formatBRL(r.investorShare)}</td>
                    <td className="py-2 px-2 text-right text-blue-600 font-medium">{formatBRL(r.companyShare)}</td>
                    <td className="py-2 px-2 text-right font-bold text-gray-900">{r.roi.toFixed(2)}%</td>
                  </tr>
                ))}
                {/* Summary row */}
                {totals && (
                  <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                    <td className="py-2 px-2 text-gray-700">Total</td>
                    <td className="py-2 px-2 text-right text-gray-700">-</td>
                    <td className="py-2 px-2 text-right text-gray-700">{totals.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{formatBRL(totals.totalImportCost)}</td>
                    <td className="py-2 px-2 text-right text-gray-700">{formatBRL(totals.grossRevenue)}</td>
                    <td className="py-2 px-2 text-right text-red-500">{formatBRL(totals.salesTax)}</td>
                    <td className="py-2 px-2 text-right text-amber-600">{formatBRL(totals.opExpenses)}</td>
                    <td className="py-2 px-2 text-right text-gray-800">{formatBRL(totals.netProfit)}</td>
                    <td className="py-2 px-2 text-right text-emerald-600">{formatBRL(totals.investorShare)}</td>
                    <td className="py-2 px-2 text-right text-blue-600">{formatBRL(totals.companyShare)}</td>
                    <td className="py-2 px-2 text-right text-gray-900">-</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cumulative Chart */}
      {chartData.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Ganhos Acumulados do Investidor
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(value) => [formatBRL(Number(value)), "Acumulado Investidor"]}
                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
              />
              <Area
                type="monotone"
                dataKey="acumulado"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.15}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Salvar e registrar aceite do cliente */}
      {results && results.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Save size={18} className="text-gray-500" />
            <h3 className="text-sm font-semibold text-gray-700">Registrar Simulacao para o Cliente</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-1">
              <label className={labelClass}>Nome da Simulacao</label>
              <input
                type="text"
                value={simulationName}
                onChange={(e) => setSimulationName(e.target.value)}
                placeholder="Ex: Importacao Eletronicos - Cliente X"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-1">
              <label className={labelClass}>Lead / CRM (opcional)</label>
              <select value={leadId} onChange={(e) => { setLeadId(e.target.value); if (e.target.value) setUserId(""); }} className={inputClass}>
                <option value="">Nenhum</option>
                {leadOptions.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className={labelClass}>Ou Usuário Cadastrado</label>
              <select value={userId} onChange={(e) => { setUserId(e.target.value); if (e.target.value) setLeadId(""); }} className={inputClass}>
                <option value="">Nenhum</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === "INVESTOR" ? "Investidor" : "Tomador"})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className={labelClass}>Prazo Estimado (meses)</label>
              <input
                type="number"
                min={1}
                value={expectedMonths}
                onChange={(e) => setExpectedMonths(parseInt(e.target.value) || 1)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className={labelClass}>Aporte Minimo</label>
              <CurrencyInput value={minInvestment} onChange={setMinInvestment} className={inputClass} />
            </div>
          </div>

          <div className="mt-4">
            <label className={labelClass}>Sobre a Oportunidade (o investidor ve este texto)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Descreva o produto, o fornecedor, e por que essa oportunidade e atrativa agora."
              className={inputClass}
            />
          </div>

          <div className="mt-4">
            <label className={labelClass}>Riscos Declarados (o investidor ve este texto)</label>
            <textarea
              value={riskNotes}
              onChange={(e) => setRiskNotes(e.target.value)}
              rows={3}
              placeholder="Ex: variacao cambial, atraso na liberacao alfandegaria, risco de nao vender o lote inteiro no prazo estimado."
              className={inputClass}
            />
          </div>

          <div className="flex justify-end mt-4">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <Save size={14} />
                {saving ? "Salvando..." : "Salvar Simulacao"}
              </button>
          </div>
        </div>
      )}

      {/* Simulacoes Registradas */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <FolderOpen size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">Simulacoes Registradas</h3>
        </div>
        {savedSimulations.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma simulacao registrada ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Nome</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Destinatário</th>
                  <th className="text-center py-2 px-3 font-medium text-gray-500">Status</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500">Projeto</th>
                  <th className="text-right py-2 px-3 font-medium text-gray-500">Acoes</th>
                </tr>
              </thead>
              <tbody>
                {savedSimulations.map((sim) => (
                  <tr key={sim.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-3 font-medium text-gray-700">{sim.name}</td>
                    <td className="py-2 px-3 text-gray-600">
                      {sim.lead?.name ? (
                        <span className="text-gray-600">CRM: {sim.lead.name}</span>
                      ) : sim.user?.name ? (
                        <span className="text-[#DF9A00] font-semibold">
                          {sim.user.role === "INVESTOR" ? "Investidor" : "Tomador"}: {sim.user.name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <StatusBadge status={sim.status} />
                    </td>
                    <td className="py-2 px-3 text-gray-600">{sim.project?.name || "—"}</td>
                    <td className="py-2 px-3 text-right">
                      {sim.status === "ENVIADA" ? (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleDecision(sim.id, "ACEITA")}
                            disabled={decidingId === sim.id}
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors disabled:opacity-50"
                          >
                            <CheckCircle2 size={12} />
                            Aceitar
                          </button>
                          <button
                            onClick={() => handleDecision(sim.id, "RECUSADA")}
                            disabled={decidingId === sim.id}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors disabled:opacity-50"
                          >
                            <XCircle size={12} />
                            Recusar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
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
