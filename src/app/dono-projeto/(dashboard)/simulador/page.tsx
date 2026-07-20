import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getSimulations } from "@/lib/actions-simulations";
import { PropostasList } from "../projetos/PropostasList";

export default async function TomadorSimuladorPage() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") redirect("/login");

  const res = await getSimulations();
  const simulations = "data" in res && res.data ? res.data : [];

  return (
    <div className="space-y-6 pb-12">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-black text-white tracking-tight">Simulador</h1>
        <p className="text-sm text-slate-400 mt-1">
          Visualize propostas de escalamento de lotes enviadas pela APTRADE
        </p>
      </div>

      {simulations.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center rounded-[28px] border border-white/[0.06] bg-white/[0.02]">
          Nenhuma proposta enviada para a sua conta ainda.
        </p>
      ) : (
        <PropostasList simulations={simulations} />
      )}
    </div>
  );
}
