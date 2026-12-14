// Canais de venda do tomador (gravados em CycleSale.channel)
export const SALES_CHANNELS = [
  { key: "LOJA_FISICA", label: "Loja física" },
  { key: "MARKETPLACE", label: "Marketplace (Mercado Livre, Shopee, Amazon…)" },
  { key: "SITE_REDES", label: "Site / redes sociais" },
  { key: "ATACADO", label: "Atacado / revenda" },
] as const;

export type SalesChannelKey = (typeof SALES_CHANNELS)[number]["key"];

export function channelLabel(key: string | null | undefined): string {
  if (!key) return "Não informado";
  return SALES_CHANNELS.find((c) => c.key === key)?.label.split(" (")[0] ?? key;
}
