import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMarketTrendsForInvestor } from "@/lib/actions-market-trends";
import { MercadoClient } from "./MercadoClient";

export default async function MercadoPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await getMarketTrendsForInvestor();
  if ("error" in result) redirect("/login");

  return (
    <div className="space-y-6 pb-12">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Radar de Mercado</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
          Termos em alta no Mercado Livre por categoria, coletados semanalmente — para onde a demanda está indo.
        </p>
      </div>

      <MercadoClient trends={result.data ?? []} />
    </div>
  );
}
