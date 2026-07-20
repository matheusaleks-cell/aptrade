// Cálculos de estatísticas de investidor/tomador reaproveitados por getInvestorDetail
// (actions-investors.ts), pela página de detalhe do tomador (admin/tomadores/[id]) e pela
// ficha 360° unificada (actions-users.ts) — mantidos num só lugar para as três telas nunca
// divergirem sobre o que conta como "projeto ativo" ou "ciclo concluído".

interface InvestmentForStats {
  amount: number;
  netReturn: number | null;
  status: string;
  operation: { projectId: string };
}

export function computeInvestorStats(investments: InvestmentForStats[]) {
  const totalInvested = investments.reduce((sum, i) => sum + i.amount, 0);
  const totalReceived = investments.reduce((sum, i) => sum + (i.netReturn ?? 0), 0);
  const activeProjects = new Set(
    investments.filter((i) => i.status !== "SETTLED").map((i) => i.operation.projectId)
  ).size;
  const roi = totalInvested > 0 ? parseFloat(((totalReceived / totalInvested) * 100).toFixed(2)) : 0;

  return { totalInvested, totalReceived, roi, activeProjects };
}

interface CycleForStats {
  status: string;
  grossRevenue: number;
  companyShare: number;
}

interface OperationForStats {
  status: string;
  cycles: CycleForStats[];
}

interface OwnedProjectForStats {
  status: string;
  operations: OperationForStats[];
}

export function computeOwnerStats(ownedProjects: OwnedProjectForStats[]) {
  let totalGrossRevenue = 0;
  let totalCompanyShare = 0;

  ownedProjects.forEach((p) =>
    p.operations.forEach((op) =>
      op.cycles.forEach((c) => {
        if (c.status === "COMPLETED") {
          totalGrossRevenue += c.grossRevenue;
          totalCompanyShare += c.companyShare;
        }
      })
    )
  );

  const activeProjectsCount = ownedProjects.filter((p) => p.status === "ACTIVE").length;
  const activeOpsCount = ownedProjects.reduce(
    (sum, p) => sum + p.operations.filter((op) => op.status === "ACTIVE" || op.status === "OPEN").length,
    0
  );

  return { totalGrossRevenue, totalCompanyShare, activeProjectsCount, activeOpsCount };
}
