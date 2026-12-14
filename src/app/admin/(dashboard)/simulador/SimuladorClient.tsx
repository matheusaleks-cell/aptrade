"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { projectFutureBatches, formatBRL, applyOrderTotals, importCostSheet, DEFAULT_CUSTOMS_EXPENSES } from "@/lib/calculations";
import { CustomsExpensesEditor } from "@/components/CustomsExpensesEditor";
import { SalesChannelsEditor } from "@/components/SalesChannelsEditor";
import { channelMix } from "@/lib/calculations";
import { ImportCostBreakdownCard } from "@/components/ImportCostBreakdownCard";
import type { SimulatorInputs, BatchProjection } from "@/lib/calculations";
import { saveSimulation } from "@/lib/actions-simulations";
import { getActionError } from "@/lib/safe-action-client";
import { StatusBadge } from "@/components/StatusBadge";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";
import { PercentInput } from "@/components/inputs/PercentInput";
import { Calculator, Play, TrendingUp, Save, CheckCircle2, XCircle, FolderOpen, FileText, RefreshCw, ArrowLeft, ArrowRight, Lightbulb, Check } from "lucide-react";
import { InfoTooltip } from "@/components/InfoTooltip";
import { RecipientPicker, emptyNewPerson, newPersonMissing, toNewPersonPayload, type NewPersonInput } from "./RecipientPicker";
import { CredentialsDialog, type GeneratedCredential } from "@/components/CredentialsDialog";
import Link from "next/link";
import { SelectOrCreate } from "@/components/inputs/SelectOrCreate";
import { NcmField } from "../projetos/novo/NcmField";
import { ORIGIN_COUNTRIES } from "@/lib/catalogs";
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
    orderQuantity: 1000,
    freightTotalUSD: 3000,
    insuranceTotalUSD: 500,
    ipiRate: 0,
    icmsPresumedCreditPct: 0,
    aptradeFeePct: 0.033,
    customsExpenses: DEFAULT_CUSTOMS_EXPENSES.map((e) => ({ ...e })),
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
    aptradeSharePct: (systemConfig as { aptradeSharePct?: number } | undefined)?.aptradeSharePct ?? 0.1,
    numBatches: 7,
  };
}

// Migra simulacoes salvas antes da divisao de capital (so tinham initialCapital).
function normalizeInputs(raw: SimulatorInputs, firstBatchUnits?: number): SimulatorInputs {
  let inputs = raw;
  if (inputs.investorCapital == null || inputs.ownerCapital == null) {
    inputs = { ...inputs, investorCapital: inputs.initialCapital ?? 0, ownerCapital: 0 };
  }
  if (!inputs.orderQuantity) {
    const q = Math.max(1, firstBatchUnits ?? 1);
    inputs = {
      ...inputs,
      orderQuantity: q,
      freightTotalUSD: inputs.freightUnitUSD * q,
      insuranceTotalUSD: inputs.insuranceUnitUSD * q,
    };
  } else if (inputs.fobTotalUSD && !inputs.customsExpenses) {
    // versão intermediária (FOB total): volta para FOB unitário
    inputs = { ...inputs, fobUnitUSD: inputs.fobTotalUSD / inputs.orderQuantity };
  }
  if (!inputs.customsExpenses) {
    inputs = {
      ...inputs,
      ipiRate: inputs.ipiRate ?? 0,
      icmsPresumedCreditPct: inputs.icmsPresumedCreditPct ?? 0,
      aptradeFeePct: inputs.aptradeFeePct ?? 0,
      customsExpenses: [
        { group: "Impostos federais/estaduais", label: "Taxa SISCOMEX", value: inputs.siscomexFixed },
        { group: "Outras", label: "Custo operacional", value: inputs.custoOpFixed },
      ],
    };
  }
  return inputs;
}

type FieldKind = "currency-brl" | "currency-usd" | "percent-fraction" | "number";
type NumericKey = { [K in keyof SimulatorInputs]-?: NonNullable<SimulatorInputs[K]> extends number ? K : never }[keyof SimulatorInputs];
type FieldDef = { key: NumericKey; label: string; step?: string; kind: FieldKind; help: string };

// 1. O ponto de partida do projeto e o PRODUTO: custo de origem, frete, seguro
// e a carga tributaria de nacionalizacao. So depois disso faz sentido falar em capital.
const productFields: FieldDef[] = [
  { key: "orderQuantity", label: "Quantidade do pedido (unidades)", step: "1", kind: "number", help: "Quantas unidades vêm neste pedido. Os valores abaixo são o TOTAL do pedido; o custo por unidade é calculado automaticamente." },
  { key: "fobUnitUSD", label: "Valor unitário FOB (USD)", kind: "currency-usd", help: "Preço FOB (Free On Board) de uma unidade, em dólares — o que se paga ao fornecedor na China. O FOB total é quantidade × valor unitário." },
  { key: "freightTotalUSD", label: "Frete internacional total (USD)", kind: "currency-usd", help: "Frete internacional de todo o pedido (China → Brasil), em dólares." },
  { key: "insuranceTotalUSD", label: "Seguro internacional total (USD)", kind: "currency-usd", help: "Seguro de toda a carga durante o transporte internacional, em dólares." },
  { key: "iiRate", label: "Alíquota II", kind: "percent-fraction", help: "Imposto de Importação — alíquota federal aplicada sobre o valor aduaneiro (FOB + frete + seguro) na nacionalização do produto." },
  { key: "ipiRate", label: "Alíquota IPI", kind: "percent-fraction", help: "IPI na importação (sobre CIF + II) e destacado na nota de saída (sobre a base do ICMS)." },
  { key: "pisRate", label: "Alíquota PIS", kind: "percent-fraction", help: "PIS aduaneiro — contribuição federal aplicada sobre o valor aduaneiro na importação." },
  { key: "cofinsRate", label: "Alíquota COFINS", kind: "percent-fraction", help: "COFINS aduaneiro — contribuição federal aplicada sobre o valor aduaneiro na importação." },
  { key: "icmsRate", label: "Alíquota ICMS", kind: "percent-fraction", help: "Alíquota do ICMS aplicada na nacionalização do produto (varia por estado e tipo de produto)." },
  { key: "icmsPresumedCreditPct", label: "Crédito presumido ICMS", kind: "percent-fraction", help: "Benefício fiscal do estado (ex.: TTD em SC), calculado sobre a base do ICMS e abatido do desembolso. Use 0 se não houver." },
  { key: "aptradeFeePct", label: "Honorários Aptrade", kind: "percent-fraction", help: "Honorários da Aptrade pela operação de importação, sobre a base do ICMS. Somam-se à participação da Aptrade no lucro." },
];

const exchangeRateField: FieldDef = {
  key: "exchangeRate",
  label: "Câmbio (R$ por US$)",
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
  { key: "salePricePerUnit", label: "Preço de venda unitário (R$)", kind: "currency-brl", help: "Preço de venda de cada unidade no mercado nacional, já nacionalizada." },
  { key: "salesTaxRate", label: "Imposto s/ Vendas", kind: "percent-fraction", help: "Alíquota de impostos sobre a receita de vendas (ex: Simples Nacional, ICMS de venda)." },
  { key: "opExRate", label: "OpEx Rate", kind: "percent-fraction", help: "Percentual da receita bruta gasto com despesas operacionais de venda (comissões, logística de distribuição, marketing etc.)." },
  { key: "aptradeSharePct", label: "Participação da Aptrade", kind: "percent-fraction", help: "Percentual do lucro líquido de cada lote que fica com a Aptrade. É descontado antes da divisão entre investidor e tomador." },
  { key: "investorSplitPct", label: "Split de Lucro do Investidor", kind: "percent-fraction", help: "Do lucro que sobra após a parte da Aptrade, o percentual que fica com o investidor — o restante fica com o tomador." },
  { key: "numBatches", label: "Número de lotes", step: "1", kind: "number", help: "Quantidade de lotes (ciclos de compra-e-venda) a projetar, reinvestindo o capital recuperado + o lucro do investidor a cada ciclo." },
];

const inputFields: FieldDef[] = [...productFields, exchangeRateField, ...capitalFields, ...salesFields];

const WIZARD_STEPS = [
  {
    title: "Partes do projeto",
    guide:
      "Diga quem participa — ou deixe em branco se for só uma simulação. O tomador é a empresa dona do produto; o investidor é quem financia. Selecione quem já tem cadastro ou cadastre na hora: para empresas, digite o CNPJ e clique em Buscar para puxar os dados da Receita Federal. Ao salvar, o sistema gera usuário e senha provisória para quem foi cadastrado agora.",
  },
  {
    title: "Produto",
    guide:
      "Descreva o que será importado. O nome vira o nome do projeto quando a proposta for aceita; a categoria liga o projeto às tendências do Mercado Livre no Radar de Mercado; a descrição é o texto que o investidor lê na oportunidade.",
  },
  {
    title: "Custos de importação",
    guide:
      "Monte o pedido como na planilha de simulação da Aptrade: quantidade, valor unitário FOB, frete e seguro internacionais (total, em dólar), as alíquotas e as despesas aduaneiras do processo. Abaixo aparece a composição: CIF, tributos, base do ICMS, notas de entrada e saída, desembolso total e custo unitário final. Use o botão ao lado do câmbio para buscar a cotação do dia.",
  },
  {
    title: "Capital e venda",
    guide:
      "Defina quanto dinheiro entra no projeto (investidor e capital próprio do tomador) e como o produto será vendido no Brasil. O split é a parte do lucro que fica com o investidor. Ao avançar, o sistema projeta os lotes.",
  },
  {
    title: "Resultado e envio",
    guide:
      "Confira a projeção lote a lote. Se algo não fizer sentido, volte e ajuste os valores. Defina prazo, aporte mínimo e riscos e salve. A simulação fica na lista abaixo, onde você pode editar, aprovar ou reprovar — ao aprovar, o projeto é criado e começa a fase de documentação.",
  },
];

function WizardStepper({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <ol className="grid grid-cols-5 gap-2">
      {WIZARD_STEPS.map((st, i) => {
        const n = i + 1;
        const done = n < step;
        const current = n === step;
        return (
          <li key={st.title}>
            <button
              type="button"
              onClick={() => onGo(n)}
              disabled={!done}
              className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
                current
                  ? "border-emerald-500 bg-emerald-50"
                  : done
                  ? "border-gray-200 bg-white hover:bg-gray-50 cursor-pointer"
                  : "border-gray-200 bg-gray-50/60 cursor-default"
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                    current ? "bg-emerald-600 text-white" : done ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {done ? <Check size={12} /> : n}
                </span>
                <span className={`text-xs font-semibold truncate ${current ? "text-emerald-800" : done ? "text-gray-700" : "text-gray-400"}`}>
                  {st.title}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
      {n}
    </span>
  );
}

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
          value={inputs[field.key] ?? 0}
          onChange={(v) => setInputs((prev) => ({ ...prev, [field.key]: v }))}
          className={inputClass}
        />
      ) : field.kind === "percent-fraction" ? (
        <PercentInput
          scale="fraction"
          value={inputs[field.key] ?? 0}
          onChange={(v) => setInputs((prev) => ({ ...prev, [field.key]: v }))}
          className={inputClass}
        />
      ) : (
        <input
          type="number"
          step={field.step || "1"}
          value={Number.isFinite(inputs[field.key]) ? Number((inputs[field.key] ?? 0).toFixed(6)) : inputs[field.key] ?? 0}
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

export function SimuladorClient({
  leadOptions,
  savedSimulations,
  userOptions,
  systemConfig,
  categoryOptions = [],
  editSimulationId,
}: {
  leadOptions: LeadOption[];
  savedSimulations: SavedSimulation[];
  userOptions: UserOption[];
  systemConfig?: SystemConfig;
  categoryOptions?: string[];
  editSimulationId?: string;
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
  const [productCategory, setProductCategory] = useState("");
  const [ncm, setNcm] = useState("");
  const [originCountry, setOriginCountry] = useState("China");
  const [riskNotes, setRiskNotes] = useState("");
  const [expectedMonths, setExpectedMonths] = useState(6);
  const [minInvestment, setMinInvestment] = useState(1000);
  const [saving, setSaving] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);
  const [step, setStep] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCredentials, setNewCredentials] = useState<GeneratedCredential[]>([]);

  const totalCapital = inputs.investorCapital + inputs.ownerCapital;
  const investorOptions = userOptions.filter((u) => u.role === "INVESTOR");
  const ownerOptions = userOptions.filter((u) => u.role === "PROJECT_OWNER");

  function handleChange(key: keyof SimulatorInputs, value: string) {
    setInputs((prev) => ({ ...prev, [key]: parseFloat(value) || 0 }));
  }

  function handleSimulate() {
    const computed = applyOrderTotals({ ...inputs, initialCapital: totalCapital });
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

  const loadedEditRef = useRef(false);
  useEffect(() => {
    if (loadedEditRef.current || !editSimulationId) return;
    loadedEditRef.current = true;
    const sim = savedSimulations.find((x) => x.id === editSimulationId);
    if (!sim) {
      toast.error("Simulação não encontrada.");
      return;
    }
    if (sim.status !== "ENVIADA") {
      toast.error("Esta simulação já foi aprovada ou reprovada e não pode ser editada.");
      router.replace(`/admin/simulacoes/${sim.id}`);
      return;
    }
    handleLoadSimulation(sim);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editSimulationId]);

  // Depois de salvar, vai para a página da simulação (após fechar o aviso de acessos, se houver)
  const [savedId, setSavedId] = useState<string | null>(null);
  useEffect(() => {
    if (savedId && newCredentials.length === 0) router.push(`/admin/simulacoes/${savedId}`);
  }, [savedId, newCredentials, router]);

  function handleLoadSimulation(sim: SavedSimulation) {
    setInputs(normalizeInputs(sim.inputs, sim.results?.[0]?.maxUnits));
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
    setProductCategory((sim.inputs as { productCategory?: string }).productCategory ?? "");
    setNcm((sim.inputs as { ncm?: string }).ncm ?? "");
    setOriginCountry((sim.inputs as { originCountry?: string }).originCountry ?? "China");
    setRiskNotes(sim.riskNotes ?? "");
    setExpectedMonths(sim.expectedMonths ?? 6);
    setMinInvestment(sim.minInvestment ?? 1000);
    const editable = sim.status === "ENVIADA";
    setEditingId(editable ? sim.id : null);
    setStep(editable ? 1 : 5);
    toast.success(editable ? `Editando "${sim.name}".` : `"${sim.name}" aberta para consulta (já foi ${sim.status === "ACEITA" ? "aprovada" : "reprovada"}).`);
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

  function validateParties(): string | null {
    if (leadId) return null;
    if (ownerMode === "new") {
      const m = newPersonMissing(ownerNew, "Tomador");
      if (m) return m;
    }
    if (investorMode === "new") {
      const m = newPersonMissing(investorNew, "Investidor");
      if (m) return m;
    }
    return null;
  }

  function goNext() {
    if (step === 1) {
      const err = validateParties();
      if (err) { toast.error(err); return; }
    }
    if (step === 2 && !simulationName.trim()) {
      toast.error("Informe o nome do produto.");
      return;
    }
    if (step === 4) {
      if (totalCapital <= 0) { toast.error("Informe o capital do projeto."); return; }
      handleSimulate();
    }
    setStep((n) => Math.min(5, n + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setStep((n) => Math.max(1, n - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSave() {
    if (!results) return;
    if (!simulationName.trim()) {
      toast.error("Informe o nome do produto (etapa 2).");
      return;
    }
    const partiesError = validateParties();
    if (partiesError) {
      toast.error(partiesError);
      setStep(1);
      return;
    }
    const investorNewValid = investorMode === "new";
    const ownerNewValid = ownerMode === "new";
    setSaving(true);
    const res = await saveSimulation({
      id: editingId ?? undefined,
      name: simulationName.trim(),
      leadId: leadId || undefined,
      investorId: investorMode === "existing" ? investorId || undefined : undefined,
      investorNew: investorNewValid ? toNewPersonPayload(investorNew) : undefined,
      ownerId: ownerMode === "existing" ? ownerId || undefined : undefined,
      ownerNew: ownerNewValid ? toNewPersonPayload(ownerNew) : undefined,
      inputs: applyOrderTotals({ ...inputs, initialCapital: totalCapital }),
      results,
      description: description.trim() || undefined,
      riskNotes: riskNotes.trim() || undefined,
      expectedMonths,
      minInvestment,
      productCategory: productCategory.trim() || undefined,
      ncm: ncm || undefined,
      originCountry: originCountry.trim() || undefined,
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(editingId ? "Simulação atualizada." : "Simulação salva.");
      const saved = (res as { data?: { id?: string; credentials?: GeneratedCredential[] } }).data;
      const creds = saved?.credentials ?? [];
      if (creds.length) setNewCredentials(creds);
      if (saved?.id) setSavedId(saved.id);
      setEditingId(null);
      setSimulationName("");
      setLeadId("");
      setInvestorMode("existing");
      setInvestorId("");
      setInvestorNew(emptyNewPerson);
      setOwnerMode("existing");
      setOwnerId("");
      setOwnerNew(emptyNewPerson);
      setDescription("");
      setProductCategory("");
      setRiskNotes("");
      setExpectedMonths(6);
      setMinInvestment(1000);
      setResults(null);
      setStep(1);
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
        aptradeShare: results.reduce((s, r) => s + (r.aptradeShare ?? 0), 0),
      }
    : null;

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-gray-900">{editingId ? "Editar simulação" : "Nova simulação"}</h1>
          <Link href="/admin/simulacoes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline">
            <FolderOpen size={15} />
            Ver simulações salvas
          </Link>
        </div>
        <p className="text-sm text-gray-500 mt-1">
          Projete o crescimento do capital ao longo de múltiplos lotes de importação
        </p>
      </div>

      <CredentialsDialog credentials={newCredentials} onClose={() => setNewCredentials([])} />

      {editingId && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="text-sm text-blue-800">
            Você está <strong>editando</strong> a simulação &quot;{simulationName}&quot;. Ao salvar, as partes precisam avaliar de novo.
          </p>
          <button
            type="button"
            onClick={() => router.push(editingId ? `/admin/simulacoes/${editingId}` : "/admin/simulacoes")}
            className="shrink-0 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
          >
            Cancelar edição
          </button>
        </div>
      )}

      <WizardStepper step={step} onGo={(n) => n < step && setStep(n)} />

      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
        <Lightbulb size={18} className="text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-gray-900">
            Passo {step} de {WIZARD_STEPS.length} — {WIZARD_STEPS[step - 1].title}
          </p>
          <p className="text-sm text-gray-600 mt-1 leading-relaxed">{WIZARD_STEPS[step - 1].guide}</p>
        </div>
      </div>

      {step === 1 && (
        <>
      {/* 1. Partes do projeto */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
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
        <div className="mt-4 max-w-md">
          <label className={labelClass}>Ou vincular a um lead do CRM (sem conta no portal ainda)</label>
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
      </div>

        </>
      )}

      {step === 2 && (
        <>
      {/* 2. Produto */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Nome do produto *</label>
            <input
              type="text"
              value={simulationName}
              onChange={(e) => setSimulationName(e.target.value)}
              placeholder="Ex: Bomba de vácuo industrial VR12"
              className={inputClass}
            />
            <p className="text-[11px] text-gray-400 mt-1">Vira o nome do projeto quando a proposta for aceita.</p>
          </div>
          <div>
            <label className={labelClass}>Categoria</label>
            <SelectOrCreate
              options={categoryOptions}
              value={productCategory}
              onChange={setProductCategory}
              placeholder="Selecione a categoria"
              createLabel="+ Cadastrar nova categoria…"
              newPlaceholder="Nome da nova categoria"
              className={inputClass}
            />
            <p className="text-[11px] text-gray-400 mt-1">Categorias mapeadas no Radar de Mercado ligam o projeto às tendências do Mercado Livre.</p>
          </div>
          <div>
            <label className={labelClass}>País de origem</label>
            <SelectOrCreate
              options={ORIGIN_COUNTRIES}
              value={originCountry}
              onChange={setOriginCountry}
              placeholder="Selecione o país"
              createLabel="+ Cadastrar outro país…"
              newPlaceholder="Nome do país"
              className={inputClass}
            />
          </div>
          <div>
            <NcmField value={ncm} onChange={(code) => setNcm(code)} productName={simulationName} inputClass={inputClass} labelClass={labelClass} />
          </div>
        </div>
        <div className="mt-4">
          <label className={labelClass}>O que é o produto (o investidor vê este texto)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Descreva o produto, o fornecedor e por que essa oportunidade é atrativa agora."
            className={inputClass}
          />
        </div>
      </div>

        </>
      )}

      {step === 3 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Pedido e tributos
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
                    value={Number(inputs.exchangeRate.toFixed(4))}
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

          <div className="mt-6">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Despesas aduaneiras do processo</h4>
            <CustomsExpensesEditor
              items={inputs.customsExpenses ?? []}
              onChange={(items) => setInputs((prev) => ({ ...prev, customsExpenses: items }))}
              inputClass={inputClass}
            />
          </div>
          <div className="mt-6">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Composição do custo do pedido</h4>
            <ImportCostBreakdownCard b={importCostSheet(inputs)} rates={inputs} />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Capital do projeto — quem financia?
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
            {(() => {
              const needed = importCostSheet(inputs).totalBRL;
              const ok = totalCapital >= needed;
              return (
                <p className={`mt-3 text-xs rounded-lg px-3 py-2 ${ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  Desembolso do pedido ({(inputs.orderQuantity ?? 0).toLocaleString("pt-BR")} un.): <strong>{formatBRL(needed)}</strong>.{" "}
                  {ok
                    ? "O capital cobre o pedido inteiro."
                    : `Faltam ${formatBRL(needed - totalCapital)}: com esse capital o 1º lote compra só parte do pedido.`}
                </p>
              );
            })()}
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
              Canais de venda do tomador
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              Por onde o produto vai ser vendido, quanto das vendas sai por cada canal, o preço e a taxa do canal (ex.: comissão do marketplace). O preço médio vira o preço de venda da simulação.
            </p>
            <SalesChannelsEditor
              inputs={inputs}
              onChange={(channels) => setInputs((prev) => ({ ...prev, salesChannels: channels }))}
              unitCost={importCostSheet(inputs).unitCostBRL}
              inputClass={inputClass}
            />
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              Venda e escala
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {salesFields.filter((f) => !(f.key === "salePricePerUnit" && channelMix(inputs).active)).map((field) => (
                <FieldInput key={field.key} field={field} inputs={inputs} setInputs={setInputs} handleChange={handleChange} inputClass={inputClass} labelClass={labelClass} />
              ))}
            </div>
          </div>
        </div>
      )}

      {step === 5 && (
        <>
      {/* Results Table */}
      {results && results.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} className="text-gray-500" />
            <h3 className="text-sm font-semibold text-gray-700">Resultado da simulação</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse whitespace-nowrap tabular-nums">
              <thead>
                <tr className="border-b border-gray-250 bg-gray-50/50 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="text-left py-3 px-1.5">Lote</th>
                  <th className="text-right py-3 px-1.5">Unidades</th>
                  <th className="text-right py-3 px-1.5">Custo importação</th>
                  <th className="text-right py-3 px-1.5">Receita bruta</th>
                  <th className="text-right py-3 px-1.5">Despesas</th>
                  <th className="text-right py-3 px-1.5 bg-gray-50/60 text-gray-700 font-bold">Lucro líquido</th>
                  <th className="text-right py-3 px-1.5 bg-emerald-50/30 text-emerald-700 font-bold">Investidor</th>
                  <th className="text-right py-3 px-1.5 bg-blue-50/20 text-blue-700 font-bold">Tomador</th>
                  <th className="text-right py-3 px-1.5 bg-amber-50/40 text-amber-700 font-bold">Aptrade</th>
                  <th className="text-right py-3 px-1.5 font-bold text-gray-700">ROI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((r) => (
                  <tr key={r.batch} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-2.5 px-1.5 font-semibold text-gray-750">Lote {r.batch}</td>
                    <td className="py-2.5 px-1.5 text-right text-gray-700">{r.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-2.5 px-1.5 text-right text-gray-700">{formatBRL(r.totalImportCost)}</td>
                    <td className="py-2.5 px-1.5 text-right text-gray-700">{formatBRL(r.grossRevenue)}</td>
                    <td className="py-2.5 px-1.5 text-right text-red-500/90">{formatBRL(r.salesTax + r.opExpenses)}</td>
                    <td className="py-2.5 px-1.5 text-right font-semibold text-gray-800 bg-gray-50/30">{formatBRL(r.netProfit)}</td>
                    <td className="py-2.5 px-1.5 text-right text-emerald-600 font-bold bg-emerald-50/10">{formatBRL(r.investorShare)}</td>
                    <td className="py-2.5 px-1.5 text-right text-blue-600 font-semibold bg-blue-50/5">{formatBRL(r.companyShare)}</td>
                    <td className="py-2.5 px-1.5 text-right text-amber-700 font-semibold bg-amber-50/20">{formatBRL(r.aptradeShare ?? 0)}</td>
                    <td className="py-2.5 px-1.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/10">
                        {(r.roi).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
                      </span>
                    </td>
                  </tr>
                ))}
                {/* Summary row */}
                {totals && (
                  <tr className="border-t-2 border-b border-gray-300 bg-slate-100/95 font-bold text-gray-900 shadow-sm">
                    <td className="py-3.5 px-1.5">
                      <span className="text-xs uppercase tracking-wider font-black text-slate-800">Total</span>
                    </td>
                    <td className="py-3.5 px-1.5 text-right text-gray-850">{totals.maxUnits.toLocaleString("pt-BR")}</td>
                    <td className="py-3.5 px-1.5 text-right text-gray-850">{formatBRL(totals.totalImportCost)}</td>
                    <td className="py-3.5 px-1.5 text-right text-gray-850">{formatBRL(totals.grossRevenue)}</td>
                    <td className="py-3.5 px-1.5 text-right text-red-600">{formatBRL(totals.salesTax + totals.opExpenses)}</td>
                    <td className="py-3.5 px-1.5 text-right font-black text-slate-950 bg-slate-200/50">{formatBRL(totals.netProfit)}</td>
                    <td className="py-3.5 px-1.5 text-right text-emerald-700 font-black bg-emerald-100/60">{formatBRL(totals.investorShare)}</td>
                    <td className="py-3.5 px-1.5 text-right text-blue-700 font-bold bg-blue-100/40">{formatBRL(totals.companyShare)}</td>
                    <td className="py-3.5 px-1.5 text-right text-amber-800 font-bold bg-amber-100/50">{formatBRL(totals.aptradeShare)}</td>
                    <td className="py-3.5 px-1.5 text-right">
                      <span className="inline-block px-2 py-1 rounded text-xs font-black bg-emerald-600 text-white shadow-sm">
                        {((totals.investorShare / (inputs.investorCapital || results[0].capital)) * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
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
            Ganhos acumulados do investidor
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
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Salvar e registrar aceite do cliente */}
      {results && results.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Condições da oferta</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className={labelClass}>Aporte Mínimo</label>
              <CurrencyInput value={minInvestment} onChange={setMinInvestment} className={inputClass} />
            </div>
          </div>

          <div className="mt-4">
            <label className={labelClass}>Riscos declarados (o investidor vê este texto)</label>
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
                {saving ? "Salvando..." : editingId ? "Salvar e abrir proposta (PDF)" : "Salvar e gerar proposta (PDF)"}
              </button>
          </div>
        </div>
      )}

        </>
      )}

      {/* Navegação do passo a passo */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBack}
          disabled={step === 1}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-0 disabled:pointer-events-none cursor-pointer"
        >
          <ArrowLeft size={14} />
          Voltar
        </button>
        <div className="flex items-center gap-3">

          {step < 5 && (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              {step === 4 ? (
                <>
                  <Play size={14} />
                  Simular e ver resultado
                </>
              ) : (
                <>
                  Avançar
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          )}
        </div>
      </div>

    </div>
  );
}
