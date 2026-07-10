import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMyOwnedProjects } from "@/lib/actions-project-owner";
import { getSimulations } from "@/lib/actions-simulations";
import { formatBRL } from "@/lib/calculations";
import Link from "next/link";
import { Briefcase, ChevronRight, FolderOpen } from "lucide-react";
import { PropostasList } from "./PropostasList";

export default async function TomadorProjetosPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [projectsRes, simulationsRes] = await Promise.all([
    getMyOwnedProjects(),
    getSimulations(),
  ]);

  const projects = "data" in projectsRes && projectsRes.data ? projectsRes.data : [];
  const simulations = "data" in simulationsRes && simulationsRes.data ? simulationsRes.data : [];

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12 animate-fade-in-up">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Meus Projetos</h1>
        <p className="text-sm text-slate-400 mt-1">
          Acompanhe seus projetos de importação ativos e avalie propostas de novos projetos enviadas pela APTRADE
        </p>
      </div>

      {/* Propostas de Projetos / Simulações do Tomador */}
      <PropostasList simulations={simulations} />

      {/* Listagem de Projetos Ativos */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Projetos Ativos</h2>
        {projects.length === 0 ? (
          <div className="rounded-[28px] border border-white/[0.06] bg-white/[0.02] p-12 text-center shadow-2xl">
            <FolderOpen size={28} className="mx-auto text-slate-500 mb-4 animate-pulse" />
            <p className="text-slate-400 text-sm">
              Nenhum projeto vinculado à sua conta ainda.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Fale com o administrador da APTRADE para registrar seu projeto.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects.map((project) => {
              return (
                <div
                  key={project.id}
                  className="rounded-[28px] border border-white/[0.06] bg-[#0b0e17] p-6 hover:border-[#F5C400]/20 transition-all duration-300 relative overflow-hidden group shadow-xl"
                >
                  {/* Efeito Glow Translúcido */}
                  <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-[#F5C400]/5 blur-2xl pointer-events-none" />

                  <div className="flex items-start justify-between border-b border-white/[0.04] pb-3">
                    <div>
                      <h3 className="font-bold text-slate-100 group-hover:text-[#F5C400] transition-colors duration-300 text-lg">
                        {project.name}
                      </h3>
                      <p className="text-xs text-slate-455 mt-0.5">
                        NCM: {project.productCategory}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 text-xs rounded-full font-bold uppercase tracking-wider ${
                        project.status === "ACTIVE"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-white/5 text-slate-400 border border-white/10"
                      }`}
                    >
                      {project.status === "ACTIVE" ? "Ativo" : project.status}
                    </span>
                  </div>

                  <div className="mt-4 pt-1 space-y-2">
                    <p className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-widest">
                      Operações Vinculadas ({project.operations.length})
                    </p>

                    {project.operations.length === 0 ? (
                      <p className="text-xs text-slate-500">Nenhuma operação criada ainda.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {project.operations.map((op) => (
                          <Link
                            key={op.id}
                            href={`/dono-projeto/projetos/${op.id}`}
                            className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.015] hover:bg-[#F5C400]/5 border border-white/[0.03] hover:border-[#F5C400]/20 transition-all group/link"
                          >
                            <div>
                              <span className="text-xs font-bold text-slate-200 group-hover/link:text-white transition-colors">
                                {op.operationCode}
                              </span>
                              <span
                                className={`ml-2 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                                  op.status === "SETTLED"
                                    ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                    : op.status === "IN_PROGRESS"
                                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                    : "bg-white/5 text-slate-400 border border-white/10"
                                }`}
                              >
                                {op.status === "SETTLED"
                                  ? "Liquidada"
                                  : op.status === "IN_PROGRESS"
                                  ? "Em andamento"
                                  : op.status}
                              </span>
                            </div>
                            <ChevronRight
                              size={14}
                              className="text-slate-500 group-hover/link:text-[#F5C400] transition-colors"
                            />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
