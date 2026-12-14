import { test, expect } from "vitest";
import { importCostSheet, type SimulatorInputs } from "@/lib/calculations";
test("custo do pedido bate com a planilha Aptrade nº 4739 (botas de compressão)", () => {
  const i = {
    orderQuantity: 504, fobUnitUSD: 50.91, freightTotalUSD: 1089, insuranceTotalUSD: 41.62, exchangeRate: 5.1414,
    iiRate: 0.2, ipiRate: 0.052, pisRate: 0.021, cofinsRate: 0.0965, icmsRate: 0.12, icmsFactor: 0.88,
    icmsPresumedCreditPct: 0.08, aptradeFeePct: 0.033,
    customsExpenses: [
      { group: "x", label: "a", value: 9738.13 - 764.48 },
      { group: "Impostos federais/estaduais", label: "b", value: 764.48 },
    ],
  } as unknown as SimulatorInputs;
  const r = importCostSheet(i);
  expect(r.totalBRL).toBeCloseTo(218362.6, 0);
  expect(r.unitCostBRL).toBeCloseTo(433.25913, 2);
});
