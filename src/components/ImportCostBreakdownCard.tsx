import { formatBRL, type ImportCostSheet, type CustomsExpense, CUSTOMS_EXPENSE_GROUPS } from "@/lib/calculations";

const usd = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD" });
const pct = (v?: number) => `${((v ?? 0) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export interface SheetRates {
  iiRate: number;
  ipiRate?: number;
  pisRate: number;
  cofinsRate: number;
  icmsRate: number;
  icmsPresumedCreditPct?: number;
  aptradeFeePct?: number;
}

/**
 * Composição do custo do pedido no formato da planilha da Aptrade:
 * China → nacionalização (base do ICMS) → notas fiscais → desembolso e custo unitário.
 */
export function ImportCostBreakdownCard({ b, rates, compact = false }: { b: ImportCostSheet; rates: SheetRates; compact?: boolean }) {
  const row = (label: string, value: string, opts: { strong?: boolean; muted?: boolean; minus?: boolean } = {}) => (
    <div className={`flex items-baseline justify-between gap-3 ${opts.strong ? "font-semibold text-gray-900" : opts.muted ? "text-gray-500" : "text-gray-700"}`}>
      <span>{label}</span>
      <span className="tabular-nums whitespace-nowrap">{opts.minus ? "− " : ""}{value}</span>
    </div>
  );
  const box = "rounded-lg border border-gray-200 p-3 print:p-2 space-y-1";
  const title = "text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1";

  return (
    <div className={`grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-3 ${compact ? "text-[11px]" : "text-xs"}`}>
      <div className={box}>
        <p className={title}>1. Na China (CIF)</p>
        {row("Quantidade", `${b.quantity.toLocaleString("pt-BR")} un.`)}
        {row("FOB (produto)", `${usd(b.fobUSD)} · ${formatBRL(b.fobBRL)}`)}
        {row("Frete internacional", `${usd(b.freightUSD)} · ${formatBRL(b.freightBRL)}`)}
        {row("Seguro internacional", `${usd(b.insuranceUSD)} · ${formatBRL(b.insuranceBRL)}`)}
        {row(`CIF (câmbio ${b.exchangeRate.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })})`, formatBRL(b.cif), { strong: true })}
        {row("Custo unitário na China (FOB)", `${formatBRL(b.unitChinaBRL)} / un.`, { muted: true })}
      </div>

      <div className={box}>
        <p className={title}>2. Nacionalização</p>
        {row(`II (${pct(rates.iiRate)})`, formatBRL(b.ii))}
        {row(`IPI importação (${pct(rates.ipiRate)})`, formatBRL(b.ipi))}
        {row(`PIS (${pct(rates.pisRate)})`, formatBRL(b.pis))}
        {row(`COFINS (${pct(rates.cofinsRate)})`, formatBRL(b.cofins))}
        {row("Despesas aduaneiras", formatBRL(b.customsExpenses))}
        {row("Subtotal", formatBRL(b.icmsSubtotal), { strong: true })}
        {row(`Base do ICMS (ICMS ${pct(rates.icmsRate)} por dentro)`, formatBRL(b.icmsBase), { strong: true })}
        {row("ICMS", formatBRL(b.icms), { muted: true })}
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 print:p-2 space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1">3. Desembolso e custo final</p>
        {row("Base do ICMS", formatBRL(b.icmsBase))}
        {row(`IPI da nota de saída (${pct(rates.ipiRate)})`, formatBRL(b.ipiInvoice))}
        {b.presumedCredit > 0 && row(`Crédito presumido ICMS (${pct(rates.icmsPresumedCreditPct)})`, formatBRL(b.presumedCredit), { minus: true })}
        {b.aptradeFee > 0 && row(`Honorários Aptrade (${pct(rates.aptradeFeePct)})`, formatBRL(b.aptradeFee))}
        {row("Desembolso total", `${formatBRL(b.totalBRL)}`, { strong: true })}
        {row("Desembolso total (USD)", usd(b.totalUSD), { muted: true })}
        <div className="pt-1 mt-1 border-t border-emerald-200 flex items-baseline justify-between gap-3">
          <span className="font-semibold text-emerald-800">Custo unitário final</span>
          <span className="text-right">
            <span className="block text-base font-black text-emerald-700 tabular-nums">{formatBRL(b.unitCostBRL)}</span>
            <span className="block text-[10px] text-emerald-700/80 tabular-nums">{usd(b.unitCostUSD)} / un.</span>
          </span>
        </div>
      </div>

      <div className="md:col-span-3 print:col-span-3 grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3">
        <div className={box}>
          <p className={title}>Nota fiscal de entrada</p>
          {row("Valor total dos produtos", formatBRL(b.entryInvoiceProducts))}
          {row("Valor total da nota", formatBRL(b.entryInvoiceTotal), { strong: true })}
        </div>
        <div className={box}>
          <p className={title}>Nota fiscal de saída</p>
          {row("Valor total dos produtos", formatBRL(b.exitInvoiceProducts))}
          {row("IPI", formatBRL(b.ipiInvoice))}
          {row("Valor total da nota", formatBRL(b.exitInvoiceTotal), { strong: true })}
        </div>
      </div>
    </div>
  );
}

/** Relação das despesas aduaneiras do processo, por grupo (somente leitura). */
export function CustomsExpensesTable({ items, compact = false }: { items: CustomsExpense[]; compact?: boolean }) {
  const groups = CUSTOMS_EXPENSE_GROUPS.map((g) => ({ g, rows: items.filter((i) => i.group === g) })).filter((x) => x.rows.length);
  const others = items.filter((i) => !(CUSTOMS_EXPENSE_GROUPS as readonly string[]).includes(i.group));
  if (others.length) groups.push({ g: "Outras" as (typeof CUSTOMS_EXPENSE_GROUPS)[number], rows: others });
  const total = items.reduce((s, i) => s + (i.value || 0), 0);
  return (
    <div className={`grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-3 ${compact ? "text-[11px]" : "text-xs"}`}>
      {groups.map(({ g, rows }) => (
        <div key={g} className="rounded-lg border border-gray-200 p-3 print:p-2 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{g}</p>
          {rows.map((r, idx) => (
            <div key={idx} className="flex justify-between gap-3 text-gray-700">
              <span>{r.label}</span>
              <span className="tabular-nums">{formatBRL(r.value)}</span>
            </div>
          ))}
        </div>
      ))}
      <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 print:p-2 flex items-center justify-between font-semibold text-gray-900">
        <span>Total das despesas</span>
        <span className="tabular-nums">{formatBRL(total)}</span>
      </div>
    </div>
  );
}
