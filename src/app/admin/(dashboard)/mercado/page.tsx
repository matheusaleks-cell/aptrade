import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMarketTrendsForInvestor } from "@/lib/actions-market-trends";
import { AdminMercadoClient } from "./AdminMercadoClient";

export default async function AdminMercadoPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/admin/login");

  const result = await getMarketTrendsForInvestor();
  const trends = "data" in result && result.data ? result.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Radar de Mercado</h1>
        <p className="text-sm text-gray-500 mt-1">
          Termos em alta no Mercado Livre por categoria mapeada, coletados semanalmente pelo job de Inngest. Para
          mapear categorias, use a aba &quot;Radar de Mercado&quot; em Configurações.
        </p>
      </div>

      <AdminMercadoClient trends={trends} />
    </div>
  );
}
