export interface ImportCostParams {
  fobValue: number;
  freight: number;
  insurance: number;
  quantity: number;
  exchangeRate: number;
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsRate: number;
  icmsFactor: number;
  siscomexFixed: number;
  customsOpCost: number;
  sellingPrice?: number;
  salesTaxRate: number;
  opExRate: number;
}

export interface NationalizationResult {
  valorAduaneiro: number;
  impostoImportacao: number;
  pis: number;
  cofins: number;
  baseIcms: number;
  icms: number;
  custoTotal: number;
  custoUnitario: number;
}

export function calcNationalization(p: ImportCostParams): NationalizationResult {
  const valorAduaneiro =
    (p.fobValue + p.freight + p.insurance) * p.quantity * p.exchangeRate;

  const impostoImportacao = valorAduaneiro * p.iiRate;
  const pis = valorAduaneiro * p.pisRate;
  const cofins = valorAduaneiro * p.cofinsRate;

  const baseIcms =
    (valorAduaneiro + impostoImportacao + pis + cofins + p.siscomexFixed) /
    p.icmsFactor;

  const icms = baseIcms * p.icmsRate;

  const custoTotal = baseIcms + p.customsOpCost;
  const custoUnitario = p.quantity > 0 ? custoTotal / p.quantity : 0;

  return {
    valorAduaneiro,
    impostoImportacao,
    pis,
    cofins,
    baseIcms,
    icms,
    custoTotal,
    custoUnitario,
  };
}

// --- Renda Fixa (FIXED) ---

export interface FixedReturnParams {
  principal: number;
  fixedRateMonthly: number;
  days: number;
}

export interface FixedReturnResult {
  grossReturn: number;
  irRate: number;
  irAmount: number;
  netReturn: number;
}

export function getIrRate(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export function calcFixedReturn(p: FixedReturnParams): FixedReturnResult {
  const months = p.days / 30;
  const grossReturn =
    p.principal * (Math.pow(1 + p.fixedRateMonthly, months) - 1);
  const irRate = getIrRate(p.days);
  const irAmount = grossReturn * irRate;
  const netReturn = grossReturn - irAmount;

  return { grossReturn, irRate, irAmount, netReturn };
}

// --- Profit Share / Reinvestimento ---

export interface ReinvestmentParams {
  capital: number;
  fobValue: number;
  freight: number;
  insurance: number;
  exchangeRate: number;
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsFactor: number;
  siscomexFixed: number;
  customsOpCost: number;
}

export interface ReinvestmentResult {
  custoVariavelUnit: number;
  custoFixoLote: number;
  maxQuantity: number;
  custoTotalImport: number;
  carryover: number;
}

export function calcReinvestment(p: ReinvestmentParams): ReinvestmentResult {
  const custoVariavelUnit =
    ((p.fobValue + p.freight + p.insurance) *
      p.exchangeRate *
      (1 + p.iiRate + p.pisRate + p.cofinsRate)) /
    p.icmsFactor;

  const custoFixoLote = p.siscomexFixed / p.icmsFactor + p.customsOpCost;

  const maxQuantityRaw = Math.floor(
    (p.capital - custoFixoLote) / custoVariavelUnit
  );

  const maxQuantity = Math.max(0, maxQuantityRaw);
  const custoTotalImport = maxQuantity > 0 ? maxQuantity * custoVariavelUnit + custoFixoLote : 0;
  const carryover = p.capital - custoTotalImport;

  return {
    custoVariavelUnit,
    custoFixoLote,
    maxQuantity,
    custoTotalImport,
    carryover,
  };
}

export interface ProfitSplitParams {
  grossRevenue: number;
  salesTaxRate: number;
  opExRate: number;
  carryover: number;
  custoTotalImport: number;
  investorSplitPct: number;
}

export interface ProfitSplitResult {
  salesTax: number;
  opExpenses: number;
  netProfit: number;
  investorShare: number;
  companyShare: number;
  capitalNext: number;
}

export function calcProfitSplit(p: ProfitSplitParams): ProfitSplitResult {
  const salesTax = p.grossRevenue * p.salesTaxRate;
  const opExpenses = p.grossRevenue * p.opExRate;

  const netProfit =
    p.grossRevenue - salesTax - opExpenses + p.carryover - p.custoTotalImport;

  const investorShare = netProfit * p.investorSplitPct;
  const companyShare = netProfit - investorShare;
  const capitalNext = p.custoTotalImport + investorShare;

  return {
    salesTax,
    opExpenses,
    netProfit,
    investorShare,
    companyShare,
    capitalNext,
  };
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatPercent(value: number): string {
  return (value * 100).toFixed(2) + "%";
}

// Separa um valor em BRL em parte inteira e decimal para tipografia "de luxo"
// (fonte maior na parte inteira, menor na decimal) - fonte unica usada por
// MoneyDisplay, StatCard e StatementContainer.
function splitFormatted(formatted: string): { int: string; dec: string } {
  const clean = formatted.replace("R$", "").replace(/\s/g, " ").trim();
  const parts = clean.split(",");
  return { int: parts[0], dec: parts[1] ? `,${parts[1]}` : "" };
}

export function splitBRL(value: number): { int: string; dec: string } {
  return splitFormatted(formatBRL(Math.abs(value)));
}

// Igual a splitBRL, mas para quando o valor ja chega formatado (ex.: "R$ 1.234,56").
export function splitFormattedBRL(formatted: string): { int: string; dec: string } {
  return splitFormatted(formatted);
}

// --- Lot Escalation Simulator ---

export interface SimulatorInputs {
  // initialCapital = investorCapital + ownerCapital (mantido explicito para
  // alimentar o motor de projecao sem depender de recalculo em cada leitura).
  initialCapital: number;
  investorCapital: number;
  ownerCapital: number;
  fobUnitUSD: number;
  freightUnitUSD: number;
  insuranceUnitUSD: number;
  exchangeRate: number;
  salePricePerUnit: number;
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsFactor: number;
  icmsRate: number;
  siscomexFixed: number;
  custoOpFixed: number;
  salesTaxRate: number;
  opExRate: number;
  investorSplitPct: number;
  /** % do lucro líquido que fica com a Aptrade (fração). Opcional: simulações antigas não têm. */
  aptradeSharePct?: number;
  numBatches: number;
  /**
   * Pedido no formato da planilha de simulação da Aptrade: quantidade, FOB unitário
   * (fobUnitUSD), frete e seguro TOTAIS em USD. Simulações antigas não têm.
   */
  orderQuantity?: number;
  /** @deprecated versão anterior (FOB total); hoje o FOB é unitário */
  fobTotalUSD?: number;
  freightTotalUSD?: number;
  insuranceTotalUSD?: number;
  /** Alíquota de IPI (fração) */
  ipiRate?: number;
  /** Crédito presumido de ICMS sobre a base do ICMS (fração) */
  icmsPresumedCreditPct?: number;
  /** Honorários da Aptrade sobre a base do ICMS (fração) */
  aptradeFeePct?: number;
  /** Despesas aduaneiras do processo, item a item (R$) */
  customsExpenses?: CustomsExpense[];
  /** Plano de vendas do tomador por canal (fatia das vendas, preço e taxa do canal) */
  salesChannels?: SalesChannelPlan[];
}

export interface SalesChannelPlan {
  /** Chave de SALES_CHANNELS (LOJA_FISICA, MARKETPLACE, SITE_REDES, ATACADO) */
  channel: string;
  /** Fatia das unidades vendidas por este canal (fração) */
  sharePct: number;
  /** Preço de venda unitário neste canal (R$) */
  price: number;
  /** Taxa/comissão do canal sobre a venda (fração) — ex.: marketplace */
  feePct: number;
}

export interface ChannelMix {
  active: boolean;
  totalShare: number;
  /** Preço médio ponderado pelas fatias */
  avgPrice: number;
  /** Taxa média dos canais sobre a receita */
  avgFeeRate: number;
}

/** Preço médio e taxa média do plano de vendas por canal. */
export function channelMix(i: SimulatorInputs): ChannelMix {
  const rows = (i.salesChannels ?? []).filter((c) => c.sharePct > 0);
  const totalShare = rows.reduce((s, c) => s + c.sharePct, 0);
  if (!rows.length || totalShare <= 0) return { active: false, totalShare: 0, avgPrice: i.salePricePerUnit, avgFeeRate: 0 };
  const avgPrice = rows.reduce((s, c) => s + c.price * c.sharePct, 0) / totalShare;
  const revenue = rows.reduce((s, c) => s + c.price * c.sharePct, 0);
  const fees = rows.reduce((s, c) => s + c.price * c.sharePct * (c.feePct || 0), 0);
  return { active: true, totalShare, avgPrice, avgFeeRate: revenue > 0 ? fees / revenue : 0 };
}

export interface CustomsExpense {
  group: string;
  label: string;
  value: number;
}

export const CUSTOMS_EXPENSE_GROUPS = [
  "Desembaraço aduaneiro",
  "Despesas armador/agente",
  "Despesas portuárias",
  "Impostos federais/estaduais",
  "Outras",
] as const;

/** Despesas típicas de um processo (base: simulação Aptrade nº 4739) */
export const DEFAULT_CUSTOMS_EXPENSES: CustomsExpense[] = [
  { group: "Desembaraço aduaneiro", label: "Despachante", value: 1621 },
  { group: "Desembaraço aduaneiro", label: "S.D.A.", value: 350 },
  { group: "Desembaraço aduaneiro", label: "Taxa expediente - despacho", value: 250 },
  { group: "Despesas armador/agente", label: "Agente de frete", value: 262 },
  { group: "Despesas portuárias", label: "Armazenagem terminal", value: 5600 },
  { group: "Impostos federais/estaduais", label: "A.F.R.M.M.", value: 610.25 },
  { group: "Impostos federais/estaduais", label: "Taxa SISCOMEX", value: 154.23 },
  { group: "Outras", label: "Taxa administrativa", value: 360 },
  { group: "Outras", label: "Fechamento de câmbio", value: 200 },
  { group: "Outras", label: "Taxa de documentação", value: 40 },
];

/** Pedido no formato da planilha (quantidade + despesas aduaneiras)? */
export function isOrderSheet(i: SimulatorInputs): boolean {
  return (i.orderQuantity ?? 0) > 0 && Array.isArray(i.customsExpenses);
}

/** Deriva valores por unidade e o fator do ICMS a partir do pedido. */
export function applyOrderTotals(inputs: SimulatorInputs): SimulatorInputs {
  const out = { ...inputs, icmsFactor: inputs.icmsRate > 0 && inputs.icmsRate < 1 ? 1 - inputs.icmsRate : inputs.icmsFactor };
  const q = inputs.orderQuantity ?? 0;
  if (q > 0) {
    out.freightUnitUSD = (inputs.freightTotalUSD ?? 0) / q;
    out.insuranceUnitUSD = (inputs.insuranceTotalUSD ?? 0) / q;
    out.fobTotalUSD = inputs.fobUnitUSD * q;
  }
  // Com plano de vendas por canal, o preço de venda é o médio ponderado
  const mix = channelMix(inputs);
  if (mix.active) out.salePricePerUnit = mix.avgPrice;
  return out;
}

export interface ImportCostSheet {
  quantity: number;
  exchangeRate: number;
  fobUSD: number;
  freightUSD: number;
  insuranceUSD: number;
  fobBRL: number;
  freightBRL: number;
  insuranceBRL: number;
  /** CIF = FOB + frete + seguro, em R$ */
  cif: number;
  ii: number;
  /** IPI na importação (sobre CIF + II) */
  ipi: number;
  pis: number;
  cofins: number;
  customsExpenses: number;
  /** Despesas que entram na nota de entrada (impostos federais/estaduais) */
  customsTaxesInInvoice: number;
  /** CIF + II + PIS + COFINS + despesas aduaneiras */
  icmsSubtotal: number;
  /** Subtotal / (1 − ICMS) — ICMS "por dentro" */
  icmsBase: number;
  icms: number;
  /** IPI destacado na nota de saída (sobre a base do ICMS) */
  ipiInvoice: number;
  presumedCredit: number;
  aptradeFee: number;
  entryInvoiceProducts: number;
  entryInvoiceTotal: number;
  exitInvoiceProducts: number;
  exitInvoiceTotal: number;
  /** Desembolso total do pedido */
  totalBRL: number;
  totalUSD: number;
  unitChinaBRL: number;
  unitCostBRL: number;
  unitCostUSD: number;
}

/**
 * Custo do pedido calculado como a planilha "Simulação de importação" da Aptrade:
 * CIF → II, IPI, PIS, COFINS → despesas aduaneiras → base do ICMS (por dentro) →
 * ICMS, IPI da nota de saída, crédito presumido e honorários → desembolso total.
 */
export function importCostSheet(raw: SimulatorInputs, quantityOverride?: number): ImportCostSheet {
  const i = applyOrderTotals(raw);
  const q = quantityOverride ?? (i.orderQuantity && i.orderQuantity > 0 ? i.orderQuantity : 1);
  const rate = i.exchangeRate;
  const fobUSD = i.fobUnitUSD * q;
  const freightUSD = i.freightUnitUSD * q;
  const insuranceUSD = i.insuranceUnitUSD * q;
  const fobBRL = fobUSD * rate;
  const freightBRL = freightUSD * rate;
  const insuranceBRL = insuranceUSD * rate;
  const cif = fobBRL + freightBRL + insuranceBRL;
  const ii = cif * i.iiRate;
  const ipiRate = i.ipiRate ?? 0;
  const ipi = (cif + ii) * ipiRate;
  const pis = cif * i.pisRate;
  const cofins = cif * i.cofinsRate;
  const expenses = i.customsExpenses ?? [
    { group: "Impostos federais/estaduais", label: "Taxa SISCOMEX", value: i.siscomexFixed },
    { group: "Outras", label: "Custo operacional", value: i.custoOpFixed },
  ];
  const customsExpenses = expenses.reduce((sum, e) => sum + (e.value || 0), 0);
  const customsTaxesInInvoice = expenses.filter((e) => e.group === "Impostos federais/estaduais").reduce((sum, e) => sum + (e.value || 0), 0);
  const icmsSubtotal = cif + ii + pis + cofins + customsExpenses;
  const icmsBase = i.icmsRate < 1 ? icmsSubtotal / (1 - i.icmsRate) : icmsSubtotal;
  const icms = icmsBase * i.icmsRate;
  const ipiInvoice = icmsBase * ipiRate;
  const presumedCredit = icmsBase * (i.icmsPresumedCreditPct ?? 0);
  const aptradeFee = icmsBase * (i.aptradeFeePct ?? 0);
  const totalBRL = icmsBase + ipiInvoice - presumedCredit + aptradeFee;
  return {
    quantity: q,
    exchangeRate: rate,
    fobUSD,
    freightUSD,
    insuranceUSD,
    fobBRL,
    freightBRL,
    insuranceBRL,
    cif,
    ii,
    ipi,
    pis,
    cofins,
    customsExpenses,
    customsTaxesInInvoice,
    icmsSubtotal,
    icmsBase,
    icms,
    ipiInvoice,
    presumedCredit,
    aptradeFee,
    entryInvoiceProducts: cif,
    entryInvoiceTotal: cif + ii + ipi + pis + cofins + customsTaxesInInvoice,
    exitInvoiceProducts: icmsBase,
    exitInvoiceTotal: icmsBase + ipiInvoice,
    totalBRL,
    totalUSD: rate > 0 ? totalBRL / rate : 0,
    unitChinaBRL: q > 0 ? fobBRL / q : 0,
    unitCostBRL: q > 0 ? totalBRL / q : 0,
    unitCostUSD: q > 0 && rate > 0 ? totalBRL / q / rate : 0,
  };
}

export interface BatchProjection {
  batch: number;
  capital: number;
  unitCostBRL: number;
  maxUnits: number;
  totalImportCost: number;
  grossRevenue: number;
  salesTax: number;
  opExpenses: number;
  netProfit: number;
  investorShare: number;
  companyShare: number;
  /** Parte da Aptrade no lote (simulações antigas não têm) */
  aptradeShare?: number;
  /** Honorários da Aptrade sobre a importação do lote (já dentro do custo) */
  aptradeFee?: number;
  roi: number;
  nextCapital: number;
}

export function projectFutureBatches(rawInputs: SimulatorInputs): BatchProjection[] {
  const inputs = applyOrderTotals(rawInputs);
  const projections: BatchProjection[] = [];
  let capital = inputs.initialCapital;

  for (let batch = 1; batch <= inputs.numBatches; batch++) {
    // 1. Calculate per-unit import cost in BRL
    const valorAduaneiroUnit =
      (inputs.fobUnitUSD + inputs.freightUnitUSD + inputs.insuranceUnitUSD) *
      inputs.exchangeRate;

    const iiUnit = valorAduaneiroUnit * inputs.iiRate;
    const pisUnit = valorAduaneiroUnit * inputs.pisRate;
    const cofinsUnit = valorAduaneiroUnit * inputs.cofinsRate;

    // ICMS gross-up: (VA + II + PIS + COFINS + siscomex_per_unit) / icmsFactor
    // siscomex is fixed per lot, so we handle it separately
    const preTaxUnit = valorAduaneiroUnit + iiUnit + pisUnit + cofinsUnit;
    const unitCostBeforeIcms = preTaxUnit / inputs.icmsFactor;

    // Per-unit cost includes the ICMS gross-up
    const sheet = isOrderSheet(inputs) ? importCostSheet(inputs) : null;
    const unitCostBRL = sheet ? sheet.unitCostBRL : unitCostBeforeIcms;

    // 2. Determine how many units we can buy with available capital
    // Total cost = units * unitCostBRL + siscomexFixed + custoOpFixed
    // No formato planilha as despesas do processo já estão no custo unitário
    const fixedCosts = sheet ? 0 : inputs.siscomexFixed / inputs.icmsFactor + inputs.custoOpFixed;
    // Com pedido definido, cada lote repete o pedido (limitado ao capital disponível)
    const affordable = Math.max(0, Math.floor((capital - fixedCosts) / unitCostBRL));
    const maxUnits = inputs.orderQuantity && inputs.orderQuantity > 0 ? Math.min(affordable, inputs.orderQuantity) : affordable;

    if (maxUnits <= 0) {
      projections.push({
        batch,
        capital,
        unitCostBRL,
        maxUnits: 0,
        totalImportCost: 0,
        grossRevenue: 0,
        salesTax: 0,
        opExpenses: 0,
        netProfit: 0,
        investorShare: 0,
        companyShare: 0,
        aptradeShare: 0,
        roi: 0,
        nextCapital: capital,
      });
      break;
    }

    const totalImportCost = maxUnits * unitCostBRL + fixedCosts;

    // 3. Calculate revenue
    const grossRevenue = maxUnits * inputs.salePricePerUnit;

    // 4. Deductions
    const salesTax = grossRevenue * inputs.salesTaxRate;
    // Despesas operacionais + taxas dos canais de venda (comissão de marketplace etc.)
    const opExpenses = grossRevenue * (inputs.opExRate + channelMix(inputs).avgFeeRate);

    // 5. Net profit
    const netProfit = grossRevenue - salesTax - opExpenses - totalImportCost;

    // 6. Divisão: Aptrade tira o % dela; o restante vai para investidor (split) e tomador
    const aptradeShare = netProfit > 0 ? netProfit * (inputs.aptradeSharePct ?? 0) : 0;
    const distributable = netProfit > 0 ? netProfit - aptradeShare : 0;
    const investorShare = distributable * inputs.investorSplitPct;
    const companyShare = distributable - investorShare;

    // 7. ROI for investor
    const roi = capital > 0 ? parseFloat(((investorShare / capital) * 100).toFixed(2)) : 0;

    // 8. Next batch capital = leftover unspent capital + cost recovered from the sale + investor's reinvested share
    const leftoverCapital = capital - totalImportCost;
    const nextCapital = leftoverCapital + totalImportCost + investorShare;

    projections.push({
      batch,
      capital,
      unitCostBRL,
      maxUnits,
      totalImportCost,
      grossRevenue,
      salesTax,
      opExpenses,
      netProfit,
      investorShare,
      companyShare,
      aptradeShare,
      aptradeFee: sheet ? (sheet.aptradeFee / sheet.quantity) * maxUnits : 0,
      roi,
      nextCapital,
    });

    capital = nextCapital;
  }

  return projections;
}
