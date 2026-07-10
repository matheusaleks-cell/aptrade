import { getSession } from "@/lib/auth";
import { getMyOwnedProject } from "@/lib/actions-project-owner";
import { CargoPipeline } from "@/components/CargoPipeline";
import { StatusBadge } from "@/components/StatusBadge";
import { formatBRL, calcNationalization } from "@/lib/calculations";
import {
  FolderOpen,
  Ship,
  Target,
  Clock,
  Users,
  Package,
  ShieldCheck,
  ShieldAlert,
  FileText,
  CheckCircle2,
  Circle,
} from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function ProjectOwnerDashboard() {
  const session = await getSession();
  const res = await getMyOwnedProject();
  const project = "data" in res && res.data ? res.data : null;

  // Busca perfil completo para mostrar checklist de onboarding
  const userProfile = session
    ? await prisma.user.findUnique({
        where: { id: session.id },
        select: {
          name: true,
          companyName: true,
          cpfCnpj: true,
          phone: true,
          street: true,
          approved: true,
          _count: { select: { documents: true } },
        },
      })
    : null;

  const docCount = userProfile?._count?.documents ?? 0;

  // Checklist de onboarding
  const checklist = [
    {
      label: "Dados da empresa preenchidos",
      done: !!(userProfile?.companyName && userProfile?.cpfCnpj),
      href: "/dono-projeto/perfil",
    },
    {
      label: "Endereço cadastrado",
      done: !!userProfile?.street,
      href: "/dono-projeto/perfil",
    },
    {
      label: "Telefone informado",
      done: !!userProfile?.phone,
      href: "/dono-projeto/perfil",
    },
    {
      label: "Documentos enviados",
      done: docCount > 0,
      href: "/dono-projeto/documentos",
    },
    {
      label: "Cadastro aprovado pelo administrador",
      done: !!userProfile?.approved,
      href: null,
    },
    {
      label: "Projeto vinculado à sua conta",
      done: !!project,
      href: null,
    },
  ];

  const completedSteps = checklist.filter((c) => c.done).length;
  const allDone = completedSteps === checklist.length;

  if (!project) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            Olá, {userProfile?.companyName || session?.name || "Tomador"} 👋
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Acompanhe seu progresso de cadastro abaixo
          </p>
        </div>

        {/* Status geral */}
        <div className="p-5 rounded-2xl border border-white/[0.06] bg-gradient-to-br from-[#0c1322]/80 to-[#060813]/90 flex items-center gap-4">
          {userProfile?.approved ? (
            <ShieldCheck size={32} className="text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert size={32} className="text-amber-400 shrink-0" />
          )}
          <div>
            <p className="text-sm font-bold text-white">
              {userProfile?.approved
                ? "Cadastro aprovado! Aguardando vinculação do projeto."
                : "Cadastro em análise pelo administrador"}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {userProfile?.approved
                ? "O administrador da APTRADE irá vincular seu projeto em breve."
                : "Complete os passos abaixo para agilizar a aprovação."}
            </p>
          </div>
        </div>

        {/* Checklist de onboarding */}
        <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-3">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-semibold text-white">
              Progresso do Cadastro
            </h2>
            <span className="text-xs font-bold text-[#F5C400]">
              {completedSteps}/{checklist.length} concluídos
            </span>
          </div>

          {/* Barra de progresso */}
          <div className="w-full bg-white/[0.04] h-2 rounded-full overflow-hidden border border-white/[0.06] mb-3">
            <div
              className="bg-gradient-to-r from-[#F5C400] to-[#DF9A00] h-full rounded-full transition-all duration-700"
              style={{ width: `${(completedSteps / checklist.length) * 100}%` }}
            />
          </div>

          <div className="space-y-2">
            {checklist.map((item, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                  item.done
                    ? "border-emerald-500/20 bg-emerald-500/5"
                    : "border-white/[0.04] bg-white/[0.01]"
                }`}
              >
                {item.done ? (
                  <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                ) : (
                  <Circle size={16} className="text-slate-600 shrink-0" />
                )}
                <span
                  className={`text-sm flex-1 ${
                    item.done ? "text-slate-300 line-through decoration-emerald-500/50" : "text-slate-300"
                  }`}
                >
                  {item.label}
                </span>
                {!item.done && item.href && (
                  <Link
                    href={item.href}
                    className="text-[11px] font-bold text-[#F5C400] hover:text-white bg-[#F5C400]/10 hover:bg-[#F5C400]/20 px-2.5 py-1 rounded-lg transition-all border border-[#F5C400]/20"
                  >
                    Completar →
                  </Link>
                )}
              </div>
            ))}
          </div>

          {allDone && (
            <div className="mt-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center">
              <p className="text-sm font-bold text-emerald-400">
                🎉 Cadastro completo! Aguarde a vinculação do seu projeto pelo administrador.
              </p>
            </div>
          )}
        </div>

        {/* Links rápidos */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { href: "/dono-projeto/perfil", label: "Meu Perfil", icon: FolderOpen, desc: "Editar dados da empresa" },
            { href: "/dono-projeto/documentos", label: "Documentos", icon: FileText, desc: `${docCount} doc(s) enviado(s)` },
            { href: "/dono-projeto/notificacoes", label: "Notificações", icon: Ship, desc: "Ver atualizações" },
          ].map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="p-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.1] transition-all group"
              >
                <Icon size={20} className="text-slate-400 group-hover:text-[#F5C400] transition-colors mb-2" />
                <p className="text-sm font-bold text-slate-200">{link.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{link.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">{project.name}</h1>
          <p className="text-sm text-slate-400 mt-1">{project.productCategory}</p>
        </div>
        {userProfile?.approved ? (
          <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border shrink-0 text-emerald-400 bg-emerald-500/10 border-emerald-500/20">
            <ShieldCheck size={12} /> Aprovado
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border shrink-0 text-amber-400 bg-amber-500/10 border-amber-500/20">
            <ShieldAlert size={12} /> Em Análise
          </span>
        )}
      </div>

      {project.operations.length === 0 ? (
        <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
          <p className="text-sm text-slate-400 text-center py-4">
            Nenhuma operação vinculada ainda. O administrador irá criar as operações do seu projeto.
          </p>
        </div>
      ) : (
        project.operations.map((op) => {
          const progress = op.totalAmount > 0 ? (op.fundedAmount / op.totalAmount) * 100 : 0;
          const estimated = op.importCosts.find((c) => !c.isActual);
          const actual = op.importCosts.find((c) => c.isActual);

          const estimatedCalc = estimated
            ? calcNationalization({
                fobValue: estimated.fobValue,
                freight: estimated.freight,
                insurance: estimated.insurance,
                quantity: estimated.quantity,
                exchangeRate: estimated.exchangeRate,
                iiRate: estimated.iiRate,
                pisRate: estimated.pisRate,
                cofinsRate: estimated.cofinsRate,
                icmsRate: estimated.icmsRate,
                icmsFactor: estimated.icmsFactor,
                siscomexFixed: estimated.siscomexFixed,
                customsOpCost: estimated.customsOpCost,
                salesTaxRate: estimated.salesTaxRate,
                opExRate: estimated.opExRate,
              })
            : null;

          const actualCalc = actual
            ? calcNationalization({
                fobValue: actual.fobValue,
                freight: actual.freight,
                insurance: actual.insurance,
                quantity: actual.quantity,
                exchangeRate: actual.exchangeRate,
                iiRate: actual.iiRate,
                pisRate: actual.pisRate,
                cofinsRate: actual.cofinsRate,
                icmsRate: actual.icmsRate,
                icmsFactor: actual.icmsFactor,
                siscomexFixed: actual.siscomexFixed,
                customsOpCost: actual.customsOpCost,
                salesTaxRate: actual.salesTaxRate,
                opExRate: actual.opExRate,
              })
            : null;

          return (
            <div key={op.id} className="space-y-6">
              {/* Pipeline de lotes */}
              <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Ship size={16} className="text-slate-400" />
                    <span className="text-sm font-semibold text-slate-200">{op.operationCode}</span>
                  </div>
                  <StatusBadge status={op.status} />
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-400 mb-3 flex items-center gap-2">
                    <FolderOpen size={12} />
                    Passo a Passo da Carga
                  </p>
                  <CargoPipeline lots={op.importLots} />
                </div>
              </div>

              {/* Progresso da Captação */}
              <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-4">
                <div className="flex items-center gap-2">
                  <Target size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-white">Progresso da Captação</h2>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Captado</span>
                    <span className="font-bold text-white">
                      {formatBRL(op.fundedAmount)} de {formatBRL(op.totalAmount)}
                    </span>
                  </div>
                  <div className="w-full bg-white/[0.04] h-2.5 rounded-full overflow-hidden border border-white/[0.06]">
                    <div
                      className="bg-gradient-to-r from-[#F5C400] to-[#DF9A00] h-full rounded-full"
                      style={{ width: `${Math.min(progress, 100)}%` }}
                    />
                  </div>
                  <p className="text-right text-xs font-bold text-[#F5C400]">{progress.toFixed(1)}%</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-white/[0.04]">
                  <div>
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Investidores</p>
                    <p className="text-sm font-bold text-white mt-1 flex items-center gap-1">
                      <Users size={12} className="text-slate-400" /> {op._count.investments}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Prazo Estimado</p>
                    <p className="text-sm font-bold text-white mt-1 flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" /> {op.expectedMonths} meses
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Aporte Mínimo</p>
                    <p className="text-sm font-bold text-white mt-1">{formatBRL(op.minInvestment)}</p>
                  </div>
                </div>
              </div>

              {/* Timeline de Ciclos */}
              <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-4">
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-white">Timeline de Ciclos</h2>
                </div>
                {op.cycles.length === 0 ? (
                  <p className="text-sm text-slate-500 py-2">Nenhum ciclo registrado ainda.</p>
                ) : (
                  <div className="space-y-4">
                    {op.cycles.map((cycle) => (
                      <div key={cycle.id} className="border border-white/[0.04] bg-white/[0.01] rounded-xl p-4">
                        <div className="flex items-center justify-between mb-3 border-b border-white/[0.03] pb-2">
                          <h3 className="text-sm font-bold text-white">Ciclo {cycle.cycleNumber}</h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              cycle.status === "COMPLETED"
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-amber-500/10 text-amber-400"
                            }`}
                          >
                            {cycle.status === "COMPLETED" ? "Finalizado" : "Ativo"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                          <div>
                            <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Qtd. Vendida</p>
                            <p className="font-bold text-white mt-1 text-sm">{cycle.quantity} un.</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Faturamento Bruto</p>
                            <p className="font-bold text-white mt-1 text-sm">{formatBRL(cycle.grossRevenue)}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Sua Fatia</p>
                            <p className="font-extrabold text-[#F5C400] mt-1 text-sm">{formatBRL(cycle.companyShare)}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Fatia do Investidor</p>
                            <p className="font-bold text-white mt-1 text-sm">{formatBRL(cycle.investorShare)}</p>
                          </div>
                        </div>
                        {cycle.sales.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-white/[0.03]">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Vendas do Ciclo</p>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-white/[0.03] text-slate-500">
                                    <th className="text-left py-1.5 font-medium">Comprador</th>
                                    <th className="text-right py-1.5 font-medium">Qtd</th>
                                    <th className="text-right py-1.5 font-medium">Total</th>
                                    <th className="text-right py-1.5 font-medium">Data</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {cycle.sales.map((sale) => (
                                    <tr key={sale.id} className="border-b border-white/[0.01]">
                                      <td className="py-1.5 text-slate-300 font-semibold">{sale.buyerName}</td>
                                      <td className="text-right py-1.5 text-slate-400">{sale.quantity}</td>
                                      <td className="text-right py-1.5 font-bold text-white">{formatBRL(sale.totalValue)}</td>
                                      <td className="text-right py-1.5 text-slate-500">
                                        {new Date(sale.saleDate).toLocaleDateString("pt-BR")}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Processo de Importação - Previsto vs Realizado */}
              <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-4">
                <div className="flex items-center gap-2">
                  <Package size={14} className="text-slate-400" />
                  <h2 className="text-sm font-semibold text-white">Processo de Importação — Previsto vs. Realizado</h2>
                </div>
                {!estimatedCalc && !actualCalc ? (
                  <p className="text-sm text-slate-500 py-2">Custos de importação não registrados.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.04] text-slate-500">
                          <th className="text-left py-2 px-2 font-medium">Item</th>
                          <th className="text-right py-2 px-2 font-medium">Previsto</th>
                          <th className="text-right py-2 px-2 font-medium">Realizado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { label: "Valor Aduaneiro", est: estimatedCalc?.valorAduaneiro, act: actualCalc?.valorAduaneiro },
                          { label: "Imposto de Importação", est: estimatedCalc?.impostoImportacao, act: actualCalc?.impostoImportacao },
                          { label: "Custo Total", est: estimatedCalc?.custoTotal, act: actualCalc?.custoTotal },
                          { label: "Custo Unitário", est: estimatedCalc?.custoUnitario, act: actualCalc?.custoUnitario },
                        ].map((row) => (
                          <tr key={row.label} className="border-b border-white/[0.015]">
                            <td className="py-2 px-2 text-slate-300 font-semibold">{row.label}</td>
                            <td className="py-2 px-2 text-right text-slate-400">{row.est != null ? formatBRL(row.est) : "—"}</td>
                            <td className="py-2 px-2 text-right text-white font-bold">{row.act != null ? formatBRL(row.act) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
