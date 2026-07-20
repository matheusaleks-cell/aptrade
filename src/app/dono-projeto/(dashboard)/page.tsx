import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMyOwnedProjects } from "@/lib/actions-project-owner";
import { getMyAccountPrefs } from "@/lib/actions-account";
import { formatBRL } from "@/lib/calculations";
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
  TrendingUp,
  MapPin,
  Calendar,
} from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function ProjectOwnerDashboard() {
  const session = await getSession();
  if (!session) redirect("/login");

  const res = await getMyOwnedProjects();
  const projects = "data" in res && res.data ? res.data : [];

  const prefsRes = await getMyAccountPrefs();
  const hideBalances = "data" in prefsRes && prefsRes.data ? prefsRes.data.hideBalances : false;
  const money = (value: number) => (hideBalances ? "R$ ••••••" : formatBRL(value));

  // Busca perfil completo para mostrar checklist de onboarding
  const userProfile = await prisma.user.findUnique({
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
  });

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
      done: projects.length > 0,
      href: null,
    },
  ];

  const completedSteps = checklist.filter((c) => c.done).length;
  const allDone = completedSteps === checklist.length;

  // Se não houver projetos, foca no onboarding completo
  if (projects.length === 0) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-fade-in-up">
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
                ? "Cadastro aprovado! Aguardando vinculação de projetos."
                : "Cadastro em análise pelo administrador"}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {userProfile?.approved
                ? "O administrador da APTRADE irá vincular seu projeto em breve."
                : "Complete os passos abaixo para agilizar a aprovação."}
            </p>
          </div>
        </div>

        {/* Checklist */}
        <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-3">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-semibold text-white">Progresso do Cadastro</h2>
            <span className="text-xs font-bold text-[#F5C400]">
              {completedSteps}/{checklist.length} concluídos
            </span>
          </div>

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
                    item.done ? "text-slate-350 line-through decoration-emerald-500/50" : "text-slate-300"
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
        </div>
      </div>
    );
  }

  // ── CÁLCULO E ESTATÍSTICAS CONSOLIDADAS ──
  const operationIds = projects.flatMap((p) => p.operations.map((op) => op.id));
  
  // Buscar ciclos faturados reais
  const dbCycles = await prisma.operationCycle.findMany({
    where: { operationId: { in: operationIds } },
    include: { operation: { include: { project: true } } },
    orderBy: { updatedAt: "desc" },
  });

  const totalGrossRevenue = dbCycles
    .filter((c) => c.status === "COMPLETED")
    .reduce((sum, c) => sum + c.grossRevenue, 0);

  const totalCompanyShare = dbCycles
    .filter((c) => c.status === "COMPLETED")
    .reduce((sum, c) => sum + c.companyShare, 0);

  const activeOperationsCount = projects.reduce(
    (sum, p) => sum + p.operations.filter((op) => op.status === "ACTIVE" || op.status === "OPEN" || op.status === "IN_PROGRESS").length,
    0
  );

  // Linha do tempo física recente: buscar os últimos 5 lotes de importação atualizados
  const recentLots = await prisma.importLot.findMany({
    where: { operationId: { in: operationIds } },
    include: { operation: { include: { project: true } } },
    orderBy: { updatedAt: "desc" },
    take: 5,
  });

  const lotStatusLabels: Record<string, string> = {
    PEDIDO_FEITO: "Pedido Realizado",
    EM_TRANSITO: "Em Trânsito Internacional",
    NACIONALIZANDO: "Desembaraço Aduaneiro",
    DISPONIVEL: "Disponível para Venda",
    LIQUIDADO: "Liquidado",
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-fade-in-up">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            Olá, {userProfile?.companyName || session?.name || "Tomador"} 👋
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Seu resumo operacional consolidado na APTRADE
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shrink-0">
            <ShieldCheck size={12} /> Homologado
          </span>
        </div>
      </div>

      {/* Grid de Estatísticas Fintech */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-[28px] border border-white/[0.06] bg-[#0b0e17] relative overflow-hidden shadow-xl">
          <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-[#F5C400]/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <TrendingUp size={14} className="text-[#F5C400]" /> Faturamento Total
          </div>
          <p className="text-xl font-black text-white">{money(totalGrossRevenue)}</p>
          <p className="text-[10px] text-slate-500 mt-1">Acumulado dos ciclos concluídos</p>
        </div>

        <div className="p-5 rounded-[28px] border border-white/[0.06] bg-[#0b0e17] relative overflow-hidden shadow-xl">
          <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-[#F5C400]/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <ShieldCheck size={14} className="text-emerald-400" /> Sua Fatia Recebida
          </div>
          <p className="text-xl font-black text-white">{money(totalCompanyShare)}</p>
          <p className="text-[10px] text-slate-500 mt-1">Líquido gerado para sua empresa</p>
        </div>

        <div className="p-5 rounded-[28px] border border-white/[0.06] bg-[#0b0e17] relative overflow-hidden shadow-xl">
          <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-[#F5C400]/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
            <Ship size={14} className="text-blue-400" /> Operações Ativas
          </div>
          <p className="text-xl font-black text-white">{activeOperationsCount}</p>
          <p className="text-[10px] text-slate-500 mt-1">Importações em andamento físico/venda</p>
        </div>
      </div>

      {/* Histórico Físico & Logístico de Containers / Lotes */}
      <div className="p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.02] shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center gap-2">
            <Package size={16} className="text-slate-450" />
            <h2 className="text-sm font-semibold text-white">Linha do Tempo Logística (Track & Trace)</h2>
          </div>
          <span className="text-[10px] text-slate-550 uppercase tracking-widest font-bold">Lotes Recentes</span>
        </div>

        {recentLots.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">Nenhum lote físico cadastrado nas operações vinculadas.</p>
        ) : (
          <div className="relative pl-6 space-y-5">
            <div className="absolute top-2 bottom-2 left-[9px] w-0.5 bg-white/5" />
            
            {recentLots.map((lot) => {
              const statusLabel = lotStatusLabels[lot.status] || lot.status;
              const isDelivered = lot.status === "LIQUIDADO" || lot.status === "DISPONIVEL";
              
              return (
                <div key={lot.id} className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.01] pb-3 last:border-0 last:pb-0">
                  <div className={`absolute -left-[21px] w-4 h-4 rounded-full border border-white/10 flex items-center justify-center ${
                    isDelivered ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-400" : "bg-[#F5C400]/20 border-[#F5C400]/30 text-[#F5C400]"
                  }`}>
                    <div className="w-1.5 h-1.5 rounded-full bg-current" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] text-slate-500 font-semibold tracking-wider block">
                      Lote: <strong className="text-slate-300 font-mono">{lot.batchCode}</strong> · {lot.operation.project.name}
                    </span>
                    <p className="text-sm font-semibold text-slate-200 mt-1">
                      Status: <span className={isDelivered ? "text-emerald-400" : "text-[#F5C400]"}>{statusLabel}</span>
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Calendar size={10} /> Atualizado em: {new Date(lot.updatedAt).toLocaleDateString("pt-BR")}
                    </span>
                    <Link
                      href={`/dono-projeto/projetos/${lot.operationId}`}
                      className="text-[10px] font-bold text-[#F5C400] hover:underline block mt-1"
                    >
                      Acessar Operação →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Links Rápidos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { href: "/dono-projeto/projetos", label: "Projetos", icon: FolderOpen, desc: `${projects.length} projeto(s)` },
          { href: "/dono-projeto/extrato", label: "Extrato", icon: FileText, desc: "Lançamentos financeiros" },
          { href: "/dono-projeto/documentos", label: "Documentos", icon: ShieldCheck, desc: `${docCount} doc(s) enviado(s)` },
          { href: "/dono-projeto/perfil", label: "Perfil", icon: Users, desc: "Dados corporativos" },
        ].map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="p-4 rounded-[28px] border border-white/[0.06] bg-[#0b0e17] hover:bg-white/[0.03] hover:border-white/[0.1] transition-all group"
            >
              <Icon size={20} className="text-slate-400 group-hover:text-[#F5C400] transition-colors mb-2" />
              <p className="text-sm font-bold text-slate-250">{link.label}</p>
              <p className="text-xs text-slate-500 mt-0.5 truncate">{link.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
