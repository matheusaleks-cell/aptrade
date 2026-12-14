import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users, Package, Calculator, TrendingUp, ClipboardList } from "lucide-react";
import { getSimulations } from "@/lib/actions-simulations";
import { getSystemConfig } from "@/lib/actions";
import { importCostSheet, isOrderSheet, channelMix } from "@/lib/calculations";
import { channelLabel } from "@/lib/sales-channels";
import { ImportCostBreakdownCard, CustomsExpensesTable } from "@/components/ImportCostBreakdownCard";
import { formatBRL } from "@/lib/calculations";
import { SimulationActions, SimulationStatusBadge } from "../SimulationActions";
import { SimulationChart } from "./SimulationChart";
import { PrintButton } from "./PrintButton";

function Card({
  title,
  icon: Icon,
  children,
  breakable = false,
  className = "",
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  /** Na impressão, permite continuar na página seguinte (blocos longos) */
  breakable?: boolean;
  className?: string;
}) {
  return (
    <section className={`bg-white rounded-xl border border-gray-200 p-6 print:rounded-lg print:px-3 print:py-2 ${breakable ? "" : "break-inside-avoid"} ${className}`}>
      <div className="flex items-center gap-2 mb-4 print:mb-1.5">
        <Icon size={17} className="text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="text-sm print:text-[12px] text-gray-800 mt-0.5">{value ?? "—"}</p>
    </div>
  );
}

const pct = (v: number) => `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const usd = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD" });

// Situação de cada parte (só na tela: não vai para a proposta impressa do cliente)
function sideStatus(s: string | null) {
  if (s === "ACEITA") return <span className="text-emerald-600 font-semibold print:hidden">· de acordo</span>;
  if (s === "RECUSADA") return <span className="text-red-600 font-semibold print:hidden">· recusou</span>;
  return <span className="text-amber-600 font-semibold print:hidden">· aguardando</span>;
}

export default async function SimulacaoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, config] = await Promise.all([getSimulations(), getSystemConfig()]);
  const sim = "data" in res && res.data ? res.data.find((s) => s.id === id) : undefined;
  if (!sim) notFound();

  const inputs = sim.inputs as typeof sim.inputs & { productCategory?: string; ncm?: string; originCountry?: string };
  const ownerLabel = sim.owner ? (sim.owner as { companyName?: string | null; tradeName?: string | null }).tradeName || (sim.owner as { companyName?: string | null }).companyName || sim.owner.name : null;
  const results = sim.results ?? [];
  const unitCost = results[0]?.unitCostBRL ?? 0;
  const hasParties = !!(sim.owner || sim.investor || sim.lead);
  const totals = {
    units: results.reduce((s, r) => s + r.maxUnits, 0),
    revenue: results.reduce((s, r) => s + r.grossRevenue, 0),
    profit: results.reduce((s, r) => s + r.netProfit, 0),
    investor: results.reduce((s, r) => s + r.investorShare, 0),
    company: results.reduce((s, r) => s + r.companyShare, 0),
    aptrade: results.reduce((s, r) => s + (r.aptradeShare ?? 0), 0),
  };

  const conditions = (className: string) => (
    <Card title="Condições da oferta" icon={ClipboardList} className={className}>
      <div className="grid grid-cols-2 gap-4 print:gap-2">
        <Field label="Prazo estimado" value={sim.expectedMonths ? `${sim.expectedMonths} meses` : null} />
        <Field label="Aporte mínimo" value={sim.minInvestment ? formatBRL(sim.minInvestment) : null} />
      </div>
      <div className="mt-4 print:mt-2">
        <Field label="Riscos declarados" value={sim.riskNotes ? <span className="whitespace-pre-line">{sim.riskNotes}</span> : null} />
      </div>
    </Card>
  );

  const company = config as typeof config & { companyCnpj?: string | null; supportEmail?: string | null; supportPhone?: string | null };
  const cnpj = company.companyCnpj
    ? company.companyCnpj.replace(/\D/g, "").replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")
    : null;
  const docNumber = `SIM-${sim.id.slice(-8).toUpperCase()}`;
  const issuedAt = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const statusLabel = sim.status === "ACEITA" ? "Aprovada" : sim.status === "RECUSADA" ? "Reprovada" : "Em análise";

  let acc = 0;
  const chartData = results.map((r) => {
    acc += r.investorShare;
    return { name: `Lote ${r.batch}`, lucro: r.netProfit, investidorAcumulado: acc };
  });

  return (
    <div className="space-y-6 print:space-y-2">
      {/* ===== Documento impresso: cabeçalho ===== */}
      <header className="hidden print:block">
        <div className="flex items-stretch justify-between gap-4 rounded-lg bg-[#0B1020] px-5 py-3 text-white">
          <img src="/logo.png" alt="Aptrade Comércio Exterior" className="h-10 w-auto self-center" />
          <div className="text-right text-[10px] leading-relaxed text-slate-300">
            <p className="text-[12px] font-bold text-white">{company.companyName}</p>
            {cnpj && <p>CNPJ {cnpj}</p>}
            {(company.supportPhone || company.supportEmail) && (
              <p>{[company.supportPhone, company.supportEmail].filter(Boolean).join(" · ")}</p>
            )}
          </div>
        </div>
        <div className="h-1 rounded-b bg-[#F5C400]" />

        <div className="mt-3 flex items-end justify-between gap-4 border-b border-gray-200 pb-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6D00]">Proposta de simulação de importação</p>
            <h1 className="mt-0.5 text-xl font-extrabold text-gray-900">{sim.name}</h1>
          </div>
          <table className="text-[10px] text-gray-600">
            <tbody>
              <tr><td className="pr-3 text-gray-400">Documento</td><td className="font-semibold text-gray-800">{docNumber}</td></tr>
              <tr><td className="pr-3 text-gray-400">Emissão</td><td className="font-semibold text-gray-800">{issuedAt}</td></tr>
              <tr><td className="pr-3 text-gray-400">Situação</td><td className="font-semibold text-gray-800">{statusLabel}</td></tr>
            </tbody>
          </table>
        </div>
      </header>


      <Link href="/admin/simulacoes" className="print:hidden inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft size={14} />
        Simulações
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl print:text-xl font-bold text-gray-900">{sim.name}</h1>
            <SimulationStatusBadge status={sim.status} hasParties={hasParties} />
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Criada em {new Date(sim.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}
            {sim.project && <> · Projeto: <Link href={`/admin/projetos/${sim.project.id}`} className="font-medium text-emerald-700 hover:underline">{sim.project.name}</Link></>}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          <PrintButton />
          <SimulationActions id={sim.id} name={sim.name} status={sim.status} projectId={sim.project?.id} size="md" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-3 gap-6 print:gap-3">
        <Card title="Partes" icon={Users}>
          {sim.lead ? (
            <Field label="Lead do CRM" value={sim.lead.name} />
          ) : hasParties ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Tomador" value={sim.owner ? <>{ownerLabel} {sideStatus(sim.ownerStatus)}</> : null} />
              <Field label="Investidor" value={sim.investor ? <>{sim.investor.name} {sideStatus(sim.investorStatus)}</> : null} />
            </div>
          ) : (
            <p className="text-sm text-gray-500">Simulação sem partes vinculadas (só simulação).</p>
          )}
        </Card>

        <Card title="Produto" icon={Package}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nome" value={sim.name} />
              <Field label="Categoria" value={inputs.productCategory} />
              <Field label="NCM" value={inputs.ncm} />
              <Field label="País de origem" value={inputs.originCountry} />
            </div>
            <Field label="Descrição" value={sim.description ? <span className="whitespace-pre-line">{sim.description}</span> : null} />
          </div>
        </Card>

        {conditions("hidden print:block")}
      </div>

      <Card title="Parâmetros" icon={Calculator}>
        <div className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-5 gap-4 print:gap-x-4 print:gap-y-2">
          <Field label="Quantidade do pedido" value={`${(inputs.orderQuantity ?? results[0]?.maxUnits ?? 0).toLocaleString("pt-BR")} un.`} />
          <Field label="Valor unitário FOB" value={usd(inputs.fobUnitUSD)} />
          <Field label="Frete + seguro" value={usd((inputs.freightTotalUSD ?? 0) + (inputs.insuranceTotalUSD ?? 0) || (inputs.freightUnitUSD + inputs.insuranceUnitUSD) * (inputs.orderQuantity ?? 1))} />
          <Field label="Câmbio" value={`R$ ${inputs.exchangeRate.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`} />
          <Field label="Alíquota II" value={pct(inputs.iiRate)} />
          <Field label="PIS / COFINS" value={`${pct(inputs.pisRate)} / ${pct(inputs.cofinsRate)}`} />
          <Field label="ICMS" value={pct(inputs.icmsRate)} />
          {isOrderSheet(inputs) ? (
            <>
              <Field label="IPI" value={pct(inputs.ipiRate ?? 0)} />
              <Field label="Crédito presumido / honorários" value={`${pct(inputs.icmsPresumedCreditPct ?? 0)} / ${pct(inputs.aptradeFeePct ?? 0)}`} />
            </>
          ) : (
            <Field label="SISCOMEX + custo fixo" value={`${formatBRL(inputs.siscomexFixed)} + ${formatBRL(inputs.custoOpFixed)}`} />
          )}
          <Field label="Aporte do investidor" value={formatBRL(inputs.investorCapital ?? inputs.initialCapital)} />
          <Field label="Capital do tomador" value={formatBRL(inputs.ownerCapital ?? 0)} />
          <Field label={channelMix(inputs).active ? "Preço médio de venda" : "Preço de venda unitário"} value={formatBRL(channelMix(inputs).active ? channelMix(inputs).avgPrice : inputs.salePricePerUnit)} />
          <Field label="Aptrade no lucro" value={pct(inputs.aptradeSharePct ?? 0)} />
          <Field label="Investidor (do que sobra)" value={pct(inputs.investorSplitPct)} />
          <Field label="Margem bruta / unidade" value={unitCost ? formatBRL(inputs.salePricePerUnit - unitCost) : null} />
        </div>
      </Card>

      <Card title="Custo do pedido" icon={Calculator}>
        <ImportCostBreakdownCard
          b={importCostSheet(inputs, inputs.orderQuantity ?? results[0]?.maxUnits)}
          rates={inputs}
          compact
        />
      </Card>

      {channelMix(inputs).active && (
        <Card title="Canais de venda do produto" icon={ClipboardList}>
          <table className="w-full text-[11px] tabular-nums">
            <thead className="text-gray-500 uppercase tracking-wider text-[10px]"><tr>
              <th className="text-left py-1">Canal</th><th className="text-right">% das vendas</th><th className="text-right">Preço / un.</th><th className="text-right">Taxa do canal</th><th className="text-right">Líquido / un.</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {(inputs.salesChannels ?? []).filter((c) => c.sharePct > 0).map((c) => (
                <tr key={c.channel}><td className="py-1">{channelLabel(c.channel)}</td><td className="text-right">{pct(c.sharePct)}</td><td className="text-right">{formatBRL(c.price)}</td><td className="text-right">{pct(c.feePct)}</td><td className="text-right">{formatBRL(c.price * (1 - c.feePct))}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {isOrderSheet(inputs) && (
        <div className="print:break-before-page">
          <Card title="Despesas aduaneiras do processo" icon={ClipboardList}>
            <CustomsExpensesTable items={inputs.customsExpenses ?? []} compact />
          </Card>
        </div>
      )}

      <Card title="Resultado" icon={TrendingUp} breakable>
        <div className="grid grid-cols-2 md:grid-cols-5 print:grid-cols-5 gap-4 print:gap-2 mb-5 print:mb-3">
          <Field label="Receita bruta total" value={formatBRL(totals.revenue)} />
          <Field label="Lucro líquido total" value={formatBRL(totals.profit)} />
          <Field label="Ganho do investidor" value={<span className="font-semibold text-emerald-700">{formatBRL(totals.investor)}</span>} />
          <Field label="Ganho do tomador" value={formatBRL(totals.company)} />
          <Field label="Aptrade (lucro)" value={formatBRL(totals.aptrade)} />
        </div>
        <div className="mb-5 print:mb-2 break-inside-avoid">
          <SimulationChart data={chartData} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm print:text-[11px]">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                <th className="text-left py-2 px-2 print:py-[3px]">Lote</th>
                <th className="text-right py-2 px-2 print:py-[3px]">Capital</th>
                <th className="text-right py-2 px-2 print:py-[3px]">Unidades</th>
                <th className="text-right py-2 px-2 print:py-[3px]">Receita</th>
                <th className="text-right py-2 px-2 print:py-[3px]">Lucro líquido</th>
                <th className="text-right py-2 px-2 print:py-[3px]">Investidor</th>
                <th className="text-right py-2 px-2 print:py-[3px]">ROI do lote</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {results.map((r) => (
                <tr key={r.batch} className="break-inside-avoid">
                  <td className="py-2 px-2 print:py-[3px] font-medium text-gray-800">Lote {r.batch}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right">{formatBRL(r.capital)}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right">{r.maxUnits.toLocaleString("pt-BR")}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right">{formatBRL(r.grossRevenue)}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right font-medium">{formatBRL(r.netProfit)}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right text-emerald-700 font-semibold">{formatBRL(r.investorShare)}</td>
                  <td className="py-2 px-2 print:py-[3px] text-right">{r.roi.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Tela: condições no fim. Na impressão elas sobem para a linha de Partes/Produto */}
      {conditions("print:hidden")}

      {/* ===== Documento impresso: rodapé (fim do documento) ===== */}
      <footer className="hidden print:block break-inside-avoid border-t border-gray-200 pt-2 text-[8.5px] leading-snug text-gray-500">
        <p>
          Simulação com valores estimados, baseada nos parâmetros informados. Não constitui oferta, promessa ou garantia de
          rentabilidade: resultados reais dependem de câmbio, prazos logísticos e aduaneiros, tributação e vendas.
        </p>
        <p className="mt-0.5 flex justify-between">
          <span>{company.companyName}{cnpj ? ` · CNPJ ${cnpj}` : ""}</span>
          <span>{docNumber}</span>
        </p>
      </footer>
    </div>
  );
}
