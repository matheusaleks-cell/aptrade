"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { projectFutureBatches, formatBRL } from "@/lib/calculations";
import type { SimulatorInputs, BatchProjection } from "@/lib/calculations";
import { saveSimulation, updateSimulationStatus } from "@/lib/actions-simulations";
import { getActionError } from "@/lib/safe-action-client";
import { StatusBadge } from "@/components/StatusBadge";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { PercentInput } from "@/components/inputs/PercentInput";
import { Calculator, Play, TrendingUp, Save, CheckCircle2, XCircle, FolderOpen, FileText, RefreshCw } from "lucide-react";
import { InfoTooltip } from "@/components/InfoTooltip";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface SystemConfig {
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsRate: number;
  salesTaxRate: number;
  opExRate: number;
  siscomexFixed: number;
  companyName?: string;
}

function buildDefaultInputs(systemConfig?: SystemConfig): SimulatorInputs {
  return {
    initialCapital: 50000,
    investorCapital: 50000,
    ownerCapital: 0,
    fobUnitUSD: 15,
    freightUnitUSD: 3,
    insuranceUnitUSD: 0.5,
    exchangeRate: 5.5,
    salePricePerUnit: 250,
    iiRate: systemConfig?.iiRate ?? 0.16,
    pisRate: systemConfig?.pisRate ?? 0.0211,
    cofinsRate: systemConfig?.cofinsRate ?? 0.0965,
    icmsFactor: systemConfig ? 1 - systemConfig.icmsRate : 0.82,
    icmsRate: systemConfig?.icmsRate ?? 0.18,
    siscomexFixed: systemConfig?.siscomexFixed ?? 154.23,
    custoOpFixed: 1500,
    salesTaxRate: systemConfig?.salesTaxRate ?? 0.08,
    opExRate: systemConfig?.opExRate ?? 0.15,
    investorSplitPct: 0.5,
    numBatches: 7,
  };
}

// Migra simulacoes salvas antes da divisao de capital (so tinham initialCapital).
function normalizeInputs(inputs: SimulatorInputs): SimulatorInputs {
  if (inputs.investorCapital != null && inputs.ownerCapital != null) return inputs;
  return { ...inputs, investorCapital: inputs.initialCapital ?? 0, ownerCapital: 0 };
}

type FieldKind = "currency-brl" | "currency-usd" | "percent-fraction" | "number";
type FieldDef = { key: keyof SimulatorInputs; label: string; step?: string; kind: FieldKind; help: string };

// 1. O ponto de partida do projeto e o PRODUTO: custo de origem, frete, seguro
// e a carga tributaria de nacionalizacao. So depois disso faz sentido falar em capital.
const productFields: FieldDef[] = [
  { key: "fobUnitUSD", label: "FOB Unitario (USD)", kind: "currency-usd", help: "Valor FOB (Free On Board) por unidade, em dólares — o preço do produto na origem (fábrica/porto de embarque), antes de frete e seguro." },
  { key: "freightUnitUSD", label: "Frete Unitario (USD)", kind: "currency-usd", help: "Custo do frete internacional por unidade, em dólares, para trazer o produto até o Brasil." },
  { key: "insuranceUnitUSD", label: "Seguro Unitario (USD)", kind: "currency-usd", help: "Custo do seguro internacional por unidade, em dólares, que cobre a carga durante o transporte." },
  { key: "iiRate", label: "Aliquota II", kind: "percent-fraction", help: "Imposto de Importação — alíquota federal aplicada sobre o valor aduaneiro (FOB + frete + seguro) na nacionalização do produto." },
  { key: "pisRate", label: "Aliquota PIS", kind: "percent-fraction", help: "PIS aduaneiro — contribuição federal aplicada sobre o valor aduaneiro na importação." },
  { key: "cofinsRate", label: "Aliquota COFINS", kind: "percent-fraction", help: "COFINS aduaneiro — contribuição federal aplicada sobre o valor aduaneiro na importação." },
  { key: "icmsFactor", label: "Fator ICMS", step: "0.01", kind: "number", help: "Fator de gross-up do ICMS (geralmente 1 - alíquota do ICMS). Usado para embutir o ICMS no custo total, já que o imposto incide 'por dentro'." },
  { key: "icmsRate", label: "Aliquota ICMS", kind: "percent-fraction", help: "Alíquota do ICMS aplicada na nacionalização do produto (varia por estado e tipo de produto)." },
  { key: "siscomexFixed", label: "SISCOMEX Fixo (R$)", kind: "currency-brl", help: "Taxa fixa de utilização do SISCOMEX cobrada por Declaração de Importação (DI), em reais." },
  { key: "custoOpFixed", label: "Custo Operacional Fixo (R$)", kind: "currency-brl", help: "Custos operacionais fixos do lote (armazenagem, despachante, transporte interno etc.), em reais, que não variam com a quantidade." },
];

const exchangeRateField: FieldDef = {
  key: "exchangeRate",
  label: "Taxa de Cambio (BRL/USD)",
  step: "0.01",
  kind: "number",
  help: "Cotação do dólar em reais usada para converter os custos em USD (FOB, frete, seguro) para BRL. Use o botão ao lado para puxar a cotação atual.",
};

// 2. Só depois de saber o custo do produto é que faz sentido perguntar quem
// financia o projeto e quanto cada parte coloca.
const capitalFields: FieldDef[] = [
  { key: "investorCapital", label: "Aporte do Investidor (R$)", kind: "currency-brl", help: "Quanto do capital total deste projeto vem do investidor — normalmente é quem financia a compra do lote." },
  { key: "ownerCapital", label: "Capital Próprio do Tomador (R$)", kind: "currency-brl", help: "Quanto do capital total vem do próprio tomador (dono do projeto) — capital próprio que ele já está colocando na operação." },
];

// 3. Por fim, venda e escala do negócio.
const salesFields: FieldDef[] = [
  { key: "salePricePerUnit", label: "Preco de Venda Unitario (R$)", kind: "currency-brl", help: "Preço de venda de cada unidade no mercado nacional, já nacionalizada." },
  { key: "salesTaxRate", label: "Imposto s/ Vendas", kind: "percent-fraction", help: "Alíquota de impostos sobre a receita de vendas (ex: Simples Nacional, ICMS de venda)." },
  { key: "opExRate", label: "OpEx Rate", kind: "percent-fraction", help: "Percentual da receita bruta gasto com despesas operacionais de venda (comissões, logística de distribuição, marketing etc.)." },
  { key: "investorSplitPct", label: "Split de Lucro do Investidor", kind: "percent-fraction", help: "Percentual do lucro líquido de cada lote que fica com o investidor — o restante fica com o tomador/empresa." },
  { key: "numBatches", label: "Numero de Lotes", step: "1", kind: "number", help: "Quantidade de lotes (ciclos de compra-e-venda) a projetar, reinvestindo o capital recuperado + o lucro do investidor a cada ciclo." },
];

const inputFields: FieldDef[] = [...productFields, exchangeRateField, ...capitalFields, ...salesFields];

function FieldInput({
  field,
  inputs,
  setInputs,
  handleChange,
  inputClass,
  labelClass,
}: {
  field: FieldDef;
  inputs: SimulatorInputs;
  setInputs: React.Dispatch<React.SetStateAction<SimulatorInputs>>;
  handleChange: (key: keyof SimulatorInputs, value: string) => void;
  inputClass: string;
  labelClass: string;
}) {
  return (
    <div>
      <label className={`${labelClass} flex items-center gap-1.5`}>
        {field.label}
        <InfoTooltip text={field.help} />
      </label>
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
  );
}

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

interface RecipientNewPerson {
  name: string;
  email: string;
  phone: string;
  cpfCnpj: string;
}

function RecipientPicker({
  roleLabel,
  options,
  mode,
  setMode,
  selectedId,
  setSelectedId,
  newPerson,
  setNewPerson,
  inputClass,
  labelClass,
  disabled,
}: {
  roleLabel: string;
  options: UserOption[];
  mode: "existing" | "new";
  setMode: (m: "existing" | "new") => void;
  selectedId: string;
  setSelectedId: (id: string) => void;
  newPerson: RecipientNewPerson;
  setNewPerson: React.Dispatch<React.SetStateAction<RecipientNewPerson>>;
  inputClass: string;
  labelClass: string;
  disabled?: boolean;
}) {
  return (
    <div className={`p-4 rounded-lg border border-gray-200 bg-gray-50/50 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      <div className="flex items-center justify-between mb-3">
        <label className="text-xs font-semibold text-gray-700">{roleLabel}</label>
        <div className="flex rounded-lg border border-gray-200 overflow-hidden text-[10px] font-bold uppercase tracking-wider">
          <button
            type="button"
            onClick={() => setMode("existing")}
            className={`px-2.5 py-1 transition-colors ${mode === "existing" ? "bg-gray-800 text-white" : "bg-white text-gray-500 hover:bg-gray-100"}`}
          >
            Selecionar
          </button>
          <button
            type="button"
            onClick={() => setMode("new")}
            className={`px-2.5 py-1 transition-colors ${mode === "new" ? "bg-gray-800 text-white" : "bg-white text-gray-500 hover:bg-gray-100"}`}
          >
            Cadastrar novo
          </button>
        </div>
      </div>

      {mode === "existing" ? (
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className={inputClass}>
          <option value="">Nenhum</option>
          {options.map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
          ))}
        </select>
      ) : (
        <div className="space-y-2">
          <input
            type="text"
            placeholder="Nome completo"
            value={newPerson.name}
            onChange={(e) => setNewPerson((prev) => ({ ...prev, name: e.target.value }))}
            className={inputClass}
          />
          <input
            type="email"
            placeholder="E-mail (recebe o link de acesso)"
            value={newPerson.email}
            onChange={(e) => setNewPerson((prev) => ({ ...prev, email: e.target.value }))}
            className={inputClass}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Telefone"
              value={newPerson.phone}
              onChange={(e) => setNewPerson((prev) => ({ ...prev, phone: e.target.value }))}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="CPF/CNPJ"
              value={newPerson.cpfCnpj}
              onChange={(e) => setNewPerson((prev) => ({ ...prev, cpfCnpj: e.target.value }))}
              className={inputClass}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface SavedSimulation {
  id: string;
  name: string;
  status: string;
  lead: { id: string; name: string } | null;
  investor: { id: string; name: string; role: string } | null;
  investorStatus: string | null;
  owner: { id: string; name: string; role: string } | null;
  ownerStatus: string | null;
  project: { id: string; name: string } | null;
  inputs: SimulatorInputs;
  results: BatchProjection[];
  description: string | null;
  riskNotes: string | null;
  expectedMonths: number | null;
  minInvestment: number | null;
  createdAt: string | Date;
}

interface NewPersonInput {
  name: string;
  email: string;
  phone: string;
  cpfCnpj: string;
}

const emptyNewPerson: NewPersonInput = { name: "", email: "", phone: "", cpfCnpj: "" };

export function SimuladorClient({
  leadOptions,
  savedSimulations,
  userOptions,
  systemConfig,
}: {
  leadOptions: LeadOption[];
  savedSimulations: SavedSimulation[];
  userOptions: UserOption[];
  systemConfig?: SystemConfig;
}) {
  const router = useRouter();
  const [inputs, setInputs] = useState<SimulatorInputs>(() => buildDefaultInputs(systemConfig));
  const [results, setResults] = useState<BatchProjection[] | null>(null);
  const [simulationName, setSimulationName] = useState("");
  const [leadId, setLeadId] = useState("");
  const [investorMode, setInvestorMode] = useState<"existing" | "new">("existing");
  const [investorId, setInvestorId] = useState("");
  const [investorNew, setInvestorNew] = useState<NewPersonInput>(emptyNewPerson);
  const [ownerMode, setOwnerMode] = useState<"existing" | "new">("existing");
  const [ownerId, setOwnerId] = useState("");
  const [ownerNew, setOwnerNew] = useState<NewPersonInput>(emptyNewPerson);
  const [description, setDescription] = useState("");
  const [riskNotes, setRiskNotes] = useState("");
  const [expectedMonths, setExpectedMonths] = useState(6);
  const [minInvestment, setMinInvestment] = useState(1000);
  const [saving, setSaving] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [fetchingRate, setFetchingRate] = useState(false);

  const totalCapital = inputs.investorCapital + inputs.ownerCapital;
  const investorOptions = userOptions.filter((u) => u.role === "INVESTOR");
  const ownerOptions = userOptions.filter((u) => u.role === "PROJECT_OWNER");

  function handleChange(key: keyof SimulatorInputs, value: string) {
    setInputs((prev) => ({ ...prev, [key]: parseFloat(value) || 0 }));
  }

  function handleSimulate() {
    const computed = { ...inputs, initialCapital: totalCapital };
    setInputs(computed);
    const projections = projectFutureBatches(computed);
    setResults(projections);
  }

  async function handleFetchExchangeRate() {
    setFetchingRate(true);
    try {
      const res = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL");
      const data = await res.json();
      const rate = parseFloat(data?.USDBRL?.bid);
      if (!rate || isNaN(rate)) throw new Error("invalid rate");
      setInputs((prev) => ({ ...prev, exchangeRate: rate }));
      toast.success(`Cotação atualizada: R$ ${rate.toFixed(4)}`);
    } catch {
      toast.error("Não foi possível buscar a cotação agora. Tente novamente em instantes.");
    } finally {
      setFetchingRate(false);
    }
  }

  function handleLoadSimulation(sim: SavedSimulation) {
    setInputs(normalizeInputs(sim.inputs));
    setResults(sim.results);
    setSimulationName(sim.name);
    setLeadId(sim.lead?.id ?? "");
    setInvestorMode("existing");
    setInvestorId(sim.investor?.id ?? "");
    setInvestorNew(emptyNewPerson);
    setOwnerMode("existing");
    setOwnerId(sim.owner?.id ?? "");
    setOwnerNew(emptyNewPerson);
    setDescription(sim.description ?? "");
    setRiskNotes(sim.riskNotes ?? "");
    setExpectedMonths(sim.expectedMonths ?? 6);
    setMinInvestment(sim.minInvestment ?? 1000);
    toast.success(`Simulação "${sim.name}" carregada no formulário.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
              <div class="card-title">Capital Total (Investidor + Tomador)</div>
              <div class="value">${formatBRL(totalCapital)}</div>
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
            Relatório gerado em ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")} · ${systemConfig?.companyName || "APTRADE Importação S.A."}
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
    const investorNewValid = investorMode === "new" && investorNew.name.trim() && investorNew.email.trim();
    const ownerNewValid = ownerMode === "new" && ownerNew.name.trim() && ownerNew.email.trim();
    if (investorMode === "new" && !investorNewValid) {
      toast.error("Preencha nome e e-mail do novo investidor, ou volte para 'selecionar existente'.");
      return;
    }
    if (ownerMode === "new" && !ownerNewValid) {
      toast.error("Preencha nome e e-mail do novo tomador, ou volte para 'selecionar existente'.");
      return;
    }
    setSaving(true);
    const res = await saveSimulation({
      name: simulationName.trim(),
      leadId: leadId || undefined,
      investorId: investorMode === "existing" ? investorId || undefined : undefined,
      investorNew: investorNewValid ? investorNew : undefined,
      ownerId: ownerMode === "existing" ? ownerId || undefined : undefined,
      ownerNew: ownerNewValid ? ownerNew : undefined,
      inputs: { ...inputs, initialCapital: totalCapital },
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
      toast.success(
        investorNewValid || ownerNewValid
          ? "Simulação registrada! O(s) novo(s) cadastro(s) já recebeu(ram) o link de acesso por e-mail."
          : "Simulacao registrada e associada com sucesso!"
      );
      setSimulationName("");
      setLeadId("");
      setInvestorMode("existing");
      setInvestorId("");
      setInvestorNew(emptyNewPerson);
      setOwnerMode("existing");
      setOwnerId("");
      setOwnerNew(emptyNewPerson);
      setDescription("");
      setRiskNotes("");
      setExpectedMonths(6);
      setMinInvestment(1000);
      router.refresh();
    }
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
        toast.success("Simulacao marcada como recusada.");
      } else if (waitingForOtherSide) {
        toast.success("Lado registrado como aceito. Aguardando o aceite do outro lado para criar o projeto.");
      } else {
        toast.success("Simulacao aceita! Projeto criado.");
      }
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

        <div className="space-y-6">
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              1. Produto e Custos de Importação
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {productFields.map((field) => (
                <FieldInput key={field.key} field={field} inputs={inputs} setInputs={setInputs} handleChange={handleChange} inputClass={inputClass} labelClass={labelClass} />
              ))}
              <div>
                <label className={`${labelClass} flex items-center gap-1.5`}>
                  {exchangeRateField.label}
                  <InfoTooltip text={exchangeRateField.help} />
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    value={inputs.exchangeRate}
                    onChange={(e) => handleChange("exchangeRate", e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleFetchExchangeRate}
                    disabled={fetchingRate}
                    title="Buscar cotação atual do dólar"
                    className="shrink-0 px-2.5 rounded-lg border border-gray-200 text-gray-500 hover:text-emerald-600 hover:border-emerald-300 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={14} className={fetchingRate ? "animate-spin" : ""} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              2. Capital do Projeto — quem financia?
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              {capitalFields.map((field) => (
                <FieldInput key={field.key} field={field} inputs={inputs} setInputs={setInputs} handleChange={handleChange} inputClass={inputClass} labelClass={labelClass} />
              ))}
              <div>
                <label className={labelClass}>Capital Total do Projeto</label>
                <div className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700">
                  {formatBRL(totalCapital)}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              3. Venda e Escala
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {salesFields.map((field) => (
                <FieldInput key={field.key} field={field} inputs={inputs} setInputs={setInputs} handleChange={handleChange} inputClass={inputClass} labelClass={labelClass} />
              ))}
            </div>
          </div>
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
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-250 bg-gray-50/50 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="text-left py-3 px-3">Lote#</th>
                  <th className="text-right py-3 px-3">Capital</th>
                  <th className="text-right py-3 px-3">Qtd Max</th>
                  <th className="text-right py-3 px-3">Custo Import</th>
                  <th className="text-right py-3 px-3">Receita Bruta</th>
                  <th className="text-right py-3 px-3">Impostos</th>
                  <th className="text-right py-3 px-3">OpEx</th>
                  <th className="text-right py-3 px-3 bg-gray-50/60 text-gray-700 font-bold">Lucro Liq</th>
                  <th className="text-right py-3 px-3 bg-emerald-50/30 text-emerald-700 font-bold">Investidor</th>
                  <th className="text-right py-3 px-3 bg-blue-50/20 text-blue-700 font-bold">Empresa</th>
                  <th className="text-right py-3 px-3 font-bold text-gray-700">ROI%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((r) => (
                  <tr key={r.batch} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-gray-750">Lote {r.batch}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700">{formatBRL(r.capital)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700">{r.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700">{formatBRL(r.totalImportCost)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700">{formatBRL(r.grossRevenue)}</td>
                    <td className="py-2.5 px-3 text-right text-red-500/90">{formatBRL(r.salesTax)}</td>
                    <td className="py-2.5 px-3 text-right text-amber-600">{formatBRL(r.opExpenses)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-gray-800 bg-gray-50/30">{formatBRL(r.netProfit)}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-600 font-bold bg-emerald-50/10">{formatBRL(r.investorShare)}</td>
                    <td className="py-2.5 px-3 text-right text-blue-600 font-semibold bg-blue-50/5">{formatBRL(r.companyShare)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/10">
                        {r.roi.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                ))}
                {/* Summary row */}
                {totals && (
                  <tr className="border-t-2 border-b border-gray-300 bg-slate-100/95 font-bold text-gray-900 shadow-sm">
                    <td className="py-3.5 px-3">
                      <span className="text-xs uppercase tracking-wider font-black text-slate-800">Total</span>
                    </td>
                    <td className="py-3.5 px-3 text-right text-gray-500">-</td>
                    <td className="py-3.5 px-3 text-right text-gray-850">{totals.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-3.5 px-3 text-right text-gray-850">{formatBRL(totals.totalImportCost)}</td>
                    <td className="py-3.5 px-3 text-right text-gray-850">{formatBRL(totals.grossRevenue)}</td>
                    <td className="py-3.5 px-3 text-right text-red-600">{formatBRL(totals.salesTax)}</td>
                    <td className="py-3.5 px-3 text-right text-amber-700">{formatBRL(totals.opExpenses)}</td>
                    <td className="py-3.5 px-3 text-right font-black text-slate-950 bg-slate-200/50">{formatBRL(totals.netProfit)}</td>
                    <td className="py-3.5 px-3 text-right text-emerald-700 font-black bg-emerald-100/60">{formatBRL(totals.investorShare)}</td>
                    <td className="py-3.5 px-3 text-right text-blue-700 font-bold bg-blue-100/40">{formatBRL(totals.companyShare)}</td>
                    <td className="py-3.5 px-3 text-right">
                      <span className="inline-block px-2 py-1 rounded text-xs font-black bg-emerald-600 text-white shadow-sm">
                        {((totals.netProfit / results[0].capital) * 100).toFixed(2)}%
                      </span>
                    </td>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Nome da Simulacao</label>
              <input
                type="text"
                value={simulationName}
                onChange={(e) => setSimulationName(e.target.value)}
                placeholder="Ex: Importacao Eletronicos - Cliente X"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Lead / CRM (opcional, sem conta no portal ainda)</label>
              <select
                value={leadId}
                onChange={(e) => {
                  setLeadId(e.target.value);
                  if (e.target.value) {
                    setInvestorMode("existing"); setInvestorId(""); setInvestorNew(emptyNewPerson);
                    setOwnerMode("existing"); setOwnerId(""); setOwnerNew(emptyNewPerson);
                  }
                }}
                className={inputClass}
              >
                <option value="">Nenhum</option>
                {leadOptions.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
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

          <p className="text-xs text-gray-400 mt-4 mb-2">
            Destinatários da Proposta — a mesma simulação pode ser enviada para o Tomador <strong>e</strong> o Investidor
            simultaneamente; o projeto só é criado quando os dois lados presentes aceitarem. Cadastre uma conta nova na
            hora se a pessoa ainda não tem acesso ao portal — o link de acesso é enviado por e-mail automaticamente.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <RecipientPicker
              roleLabel="Tomador (dono do projeto)"
              options={ownerOptions}
              mode={ownerMode}
              setMode={setOwnerMode}
              selectedId={ownerId}
              setSelectedId={setOwnerId}
              newPerson={ownerNew}
              setNewPerson={setOwnerNew}
              inputClass={inputClass}
              labelClass={labelClass}
              disabled={!!leadId}
            />
            <RecipientPicker
              roleLabel="Investidor"
              options={investorOptions}
              mode={investorMode}
              setMode={setInvestorMode}
              selectedId={investorId}
              setSelectedId={setInvestorId}
              newPerson={investorNew}
              setNewPerson={setInvestorNew}
              inputClass={inputClass}
              labelClass={labelClass}
              disabled={!!leadId}
            />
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
                      ) : sim.owner?.name || sim.investor?.name ? (
                        <div className="flex flex-col gap-0.5">
                          {sim.owner?.name && (
                            <span className="text-[#DF9A00] font-semibold">
                              Tomador: {sim.owner.name}{" "}
                              <span className="font-normal text-gray-400">({sim.ownerStatus === "ACEITA" ? "aceitou" : sim.ownerStatus === "RECUSADA" ? "recusou" : "pendente"})</span>
                            </span>
                          )}
                          {sim.investor?.name && (
                            <span className="text-emerald-600 font-semibold">
                              Investidor: {sim.investor.name}{" "}
                              <span className="font-normal text-gray-400">({sim.investorStatus === "ACEITA" ? "aceitou" : sim.investorStatus === "RECUSADA" ? "recusou" : "pendente"})</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <StatusBadge status={sim.status} />
                    </td>
                    <td className="py-2 px-3 text-gray-600">{sim.project?.name || "—"}</td>
                    <td className="py-2 px-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleLoadSimulation(sim)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
                        >
                          <FolderOpen size={12} />
                          Carregar
                        </button>
                        {sim.status === "ENVIADA" && (
                          <>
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
                          </>
                        )}
                      </div>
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
