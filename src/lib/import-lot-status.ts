export const IMPORT_LOT_STATUS_ORDER = [
  "PEDIDO_FEITO",
  "TRANSITO",
  "NACIONALIZANDO",
  "DISPONIVEL",
  "LIQUIDADO",
] as const;

export const IMPORT_LOT_STATUS_LABELS: Record<string, string> = {
  PEDIDO_FEITO: "Pedido Feito",
  TRANSITO: "Em Transito",
  NACIONALIZANDO: "Nacionalizando",
  DISPONIVEL: "Disponivel",
  LIQUIDADO: "Liquidado",
};

export function getImportLotProgress(status: string): number {
  const index = IMPORT_LOT_STATUS_ORDER.indexOf(
    status as (typeof IMPORT_LOT_STATUS_ORDER)[number]
  );
  if (index < 0) return 0;
  return Math.round(((index + 1) / IMPORT_LOT_STATUS_ORDER.length) * 100);
}
