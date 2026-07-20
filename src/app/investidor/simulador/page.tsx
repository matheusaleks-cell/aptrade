import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getSimulations } from "@/lib/actions-simulations";
import { getSystemConfig } from "@/lib/actions";
import { SimulationProposals } from "@/components/SimulationProposals";

export default async function SimuladorPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [res, systemConfig] = await Promise.all([getSimulations(), getSystemConfig()]);
  const simulations = "data" in res && res.data ? res.data : [];

  return (
    <div className="space-y-6 pb-12">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Simulador</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
          Visualize propostas de escalamento de lotes enviadas pela APTRADE
        </p>
      </div>

      <SimulationProposals simulations={simulations} companyName={systemConfig.companyName} />
    </div>
  );
}
