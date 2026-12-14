"use server";

import { prisma } from "./prisma";
import { requiredDocsFor } from "./project-documents";
import {
  authenticateUser,
  setSessionCookie,
  clearSession,
  getSession,
  hashPassword,
  verifyPassword,
  completeTotpLogin,
} from "./auth";
import { isRateLimited } from "./rate-limiter";

import { logAudit, getAuditLog as getAuditLogRaw } from "./audit";
import { AUDIT } from "./audit-actions";
import { z } from "zod";
import { adminAction, investorAction, ownerAction } from "./safe-action";
import { isValidCpfCnpj } from "./cpf-cnpj";
import { lookupCnpj } from "./actions-lookup";
import { redirect } from "next/navigation";
import { getDownloadUrl, uploadBuffer, deleteObject, downloadBuffer } from "./storage";
import { generatePixStatic } from "./pix";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { addBusinessDays } from "./holidays";

import {
  calcNationalization,
  calcFixedReturn,
  calcProfitSplit,
  calcReinvestment,
  type ImportCostParams,
} from "./calculations";

// ==================== NOTIFICATION HELPER ====================

import { notify as notifyCentral, notifyAllAdmins as notifyAllAdminsCentral } from "./notify";

async function notify(
  userId: string,
  title: string,
  message: string,
  type: string = "INFO",
  prefGate?: "notifyTransactions" | "notifyDocuments"
) {
  return notifyCentral(userId, title, message, type, prefGate);
}

async function notifyAllAdmins(title: string, message: string, type: string = "INFO") {
  return notifyAllAdminsCentral(title, message, type);
}


export async function getAuditLog() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const log = await getAuditLogRaw();
  return { success: true, data: log };
}

// ==================== AUTH ====================

function formatLockoutError(lockedUntil: Date): string {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60_000));
  return `Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em ${minutes} minuto(s).`;
}

export async function loginPortalUser(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
  if (await isRateLimited(ip)) {
    return { error: "Excesso de tentativas de login. Tente novamente em alguns minutos." };
  }

  const config = await getSystemConfig();
  if (config.maintenanceMode) {
    return { error: config.maintenanceMessage || "Plataforma em manutenção. Tente novamente em breve." };
  }

  const userAgent = (await headers()).get("user-agent") || undefined;
  const result = await authenticateUser(email, password, userAgent);
  if ("error" in result) {
    if (result.error === "locked") return { error: formatLockoutError(result.lockedUntil) };
    return { error: "Usuário/e-mail ou senha inválidos." };
  }

  if ("requiresTotp" in result && result.requiresTotp) {
    return { requiresTotp: true, pendingToken: result.pendingToken };
  }

  if (!("user" in result)) return { error: "Erro de autenticação." };

  if (result.user.role !== "INVESTOR" && result.user.role !== "PROJECT_OWNER")
    return { error: "Acesso restrito a investidores e tomadores." };

  await setSessionCookie(result.token, config.sessionDurationDays);
  return {
    success: true,
    redirectUrl: result.mustChangePassword
      ? "/trocar-senha"
      : result.user.role === "PROJECT_OWNER" ? "/dono-projeto" : "/investidor",
  };
}

export async function completeLoginWithTotp(pendingToken: string, token2fa: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
  if (await isRateLimited(ip)) {
    return { error: "Excesso de tentativas. Tente novamente em alguns minutos." };
  }

  const userAgent = (await headers()).get("user-agent") || undefined;
  const result = await completeTotpLogin(pendingToken, token2fa, userAgent);

  if ("error" in result) {
    return { error: result.error };
  }

  if (result.user.role !== "INVESTOR" && result.user.role !== "PROJECT_OWNER") {
    return { error: "Acesso negado." };
  }

  const config = await getSystemConfig();
  await setSessionCookie(result.token, config.sessionDurationDays);
  return { success: true, redirectUrl: result.user.role === "PROJECT_OWNER" ? "/dono-projeto" : "/investidor" };
}

export async function loginAdmin(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
  if (await isRateLimited(ip)) {
    return { error: "Excesso de tentativas de login. Tente novamente em alguns minutos." };
  }

  const userAgent = (await headers()).get("user-agent") || undefined;
  const result = await authenticateUser(email, password, userAgent);
  if ("error" in result) {
    if (result.error === "locked") return { error: formatLockoutError(result.lockedUntil) };
    return { error: "Usuário/e-mail ou senha inválidos." };
  }

  if ("requiresTotp" in result && result.requiresTotp) {
    return { requiresTotp: true, pendingToken: result.pendingToken };
  }

  if (!("user" in result)) return { error: "Erro de autenticação." };

  if (result.user.role !== "ADMIN")
    return { error: "Acesso restrito a administradores." };

  const config = await getSystemConfig();
  await setSessionCookie(result.token, config.sessionDurationDays);
  return { success: true, redirectUrl: result.mustChangePassword ? "/trocar-senha" : "/admin" };
}

export async function completeLoginAdminWithTotp(pendingToken: string, token2fa: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
  if (await isRateLimited(ip)) {
    return { error: "Excesso de tentativas. Tente novamente em alguns minutos." };
  }

  const userAgent = (await headers()).get("user-agent") || undefined;
  const result = await completeTotpLogin(pendingToken, token2fa, userAgent);

  if ("error" in result) {
    return { error: result.error };
  }

  if (result.user.role !== "ADMIN") {
    return { error: "Acesso negado." };
  }

  const config = await getSystemConfig();
  await setSessionCookie(result.token, config.sessionDurationDays);
  return { success: true, redirectUrl: "/admin" };
}


export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function updateMyPassword(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");

  const current = formData.get("currentPassword") as string;
  const newPass = formData.get("newPassword") as string;

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) return { error: "Usuário não encontrado." };

  const valid = await verifyPassword(current, user.password);
  if (!valid) return { error: "Senha atual incorreta." };

  const config = await getSystemConfig();
  if (newPass.length < config.passwordMinLength) {
    return { error: `A nova senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
  }

  if (newPass === current) return { error: "A nova senha precisa ser diferente da atual." };

  const hash = await hashPassword(newPass);
  // Trocar a senha encerra a obrigatoriedade de troca do primeiro acesso
  await prisma.user.update({ where: { id: session.id }, data: { password: hash, mustChangePassword: false } });
  return {
    success: true,
    redirectUrl: session.role === "ADMIN" ? "/admin" : session.role === "PROJECT_OWNER" ? "/dono-projeto" : "/investidor",
  };
}

// ==================== INVESTOR DASHBOARD ====================

// Investidores não veem quem comprou a mercadoria: dado comercial restrito ao admin.
function withoutBuyer<T extends { buyerName?: string | null }>(sale: T): Omit<T, "buyerName"> {
  const { buyerName: _omit, ...rest } = sale;
  return rest;
}

export async function getInvestorDashboardData(
  email: string, 
  projectId?: string, 
  period?: string,
  startDateStr?: string,
  endDateStr?: string
) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      investments: {
        include: {
          operation: {
            include: {
              project: true,
              importCosts: true,
              cycles: { include: { sales: true }, orderBy: { cycleNumber: "asc" } },
            },
          },
        },
      },
    },
  });

  if (!user) return null;

  // Calcular datas do intervalo
  let startDate: Date | undefined;
  let endDate: Date | undefined;

  if (startDateStr) {
    startDate = new Date(startDateStr);
  }
  if (endDateStr) {
    endDate = new Date(endDateStr);
    endDate.setHours(23, 59, 59, 999);
  }

  // Se o período fixo estiver selecionado, ele substitui as datas customizadas
  if (period && period !== "all") {
    startDate = new Date();
    endDate = undefined;
    if (period === "30") {
      startDate.setDate(startDate.getDate() - 30);
    } else if (period === "90") {
      startDate.setDate(startDate.getDate() - 90);
    } else if (period === "180") {
      startDate.setDate(startDate.getDate() - 180);
    } else if (period === "year") {
      startDate = new Date(new Date().getFullYear(), 0, 1);
    }
  }

  const withdrawals = await prisma.withdrawalRequest.findMany({
    where: { userId: user.id, status: { in: ["PENDING", "APPROVED", "PAID"] } },
    select: { amount: true },
  });
  const totalWithdrawn = withdrawals.reduce((sum, w) => sum + w.amount, 0);

  let totalPatrimonio = 0;
  let totalRendimento = 0;
  let totalDisponivel = 0;
  const capitalPoints: { label: string; capital: number }[] = [
    { label: "Início", capital: 0 },
  ];

  // Cálculo da diversificação
  const categoryMap = new Map<string, number>();
  
  // Cálculo do ROI Médio
  let investidoLiquidado = 0;
  let rendimentoLiquidado = 0;

  for (const inv of user.investments) {
    if (projectId && inv.operation.projectId !== projectId) {
      continue;
    }

    const invDate = new Date(inv.createdAt);
    const isInPeriod = (!startDate || invDate >= startDate) && (!endDate || invDate <= endDate);

    totalPatrimonio += inv.amount;
    if (inv.netReturn) {
      if (isInPeriod) {
        totalRendimento += inv.netReturn;
      }
      totalDisponivel += inv.netReturn;
    }

    if (isInPeriod) {
      capitalPoints.push({
        label: inv.operation.operationCode,
        capital: totalPatrimonio + totalRendimento,
      });
    }

    // Acumular por categoria de produto (Diversificação)
    const cat = inv.operation.project.productCategory || "Outros";
    const currentVal = categoryMap.get(cat) || 0;
    categoryMap.set(cat, currentVal + inv.amount);

    // Acumular liquidados/com retorno para ROI
    if (inv.status === "SETTLED" || inv.netReturn) {
      investidoLiquidado += inv.amount;
      rendimentoLiquidado += inv.netReturn ?? 0;
    }
  }

  const totalInvested = Array.from(categoryMap.values()).reduce((a, b) => a + b, 0);
  const diversificacao = Array.from(categoryMap.entries()).map(([name, value]) => ({
    name,
    value,
    percentage: totalInvested > 0 ? parseFloat(((value / totalInvested) * 100).toFixed(1)) : 0,
  }));

  const roiMedio = investidoLiquidado > 0 ? parseFloat(((rendimentoLiquidado / investidoLiquidado) * 100).toFixed(2)) : 0;

  // Mapear operações ativas para progresso de importações e previsões (Track & Trace)
  const activeOperations = user.investments
    .filter((inv) => inv.operation.status !== "SETTLED" && inv.operation.status !== "DRAFT")
    .map((inv) => {
      const op = inv.operation;
      let estimatedEndDate: Date | null = null;
      if (op.openDate) {
        estimatedEndDate = new Date(op.openDate);
        estimatedEndDate.setMonth(estimatedEndDate.getMonth() + op.expectedMonths);
      }
      return {
        id: op.id,
        operationCode: op.operationCode,
        projectName: op.project.name,
        amount: inv.amount,
        status: op.status,
        expectedMonths: op.expectedMonths,
        openDate: op.openDate,
        estimatedEndDate,
      };
    });

  const provisoes = activeOperations
    .filter((op) => op.estimatedEndDate !== null)
    .map((op) => ({
      operationCode: op.operationCode,
      projectName: op.projectName,
      estimatedDate: op.estimatedEndDate!,
      amount: op.amount,
    }))
    .sort((a, b) => a.estimatedDate.getTime() - b.estimatedDate.getTime());

  const userOperationIds = user.investments.map((inv) => inv.operationId);

  const whereClause: any = {
    cycle: {
      operation: {
        id: { in: userOperationIds },
      },
    },
  };
  if (projectId) {
    whereClause.cycle.operation.projectId = projectId;
  }
  if (startDate || endDate) {
    whereClause.saleDate = {};
    if (startDate) {
      whereClause.saleDate.gte = startDate;
    }
    if (endDate) {
      whereClause.saleDate.lte = endDate;
    }
  }

  const recentSales = await prisma.cycleSale.findMany({
    where: whereClause,
    take: 10,
    orderBy: { saleDate: "desc" },
    include: { cycle: { include: { operation: true } } },
  });

  return {
    user: { id: user.id, name: user.name, email: user.email, approved: user.approved },
    patrimonio: { total: totalPatrimonio, rendimiento: totalRendimento, disponivel: Math.max(0, totalDisponivel - totalWithdrawn) },
    capitalPoints,
    investments: user.investments.map((inv) => ({
      ...inv,
      operation: {
        ...inv.operation,
        cycles: inv.operation.cycles.map((c) => ({ ...c, sales: c.sales.map(withoutBuyer) })),
      },
    })),
    recentSales: recentSales.map(withoutBuyer),
    diversificacao,
    roiMedio,
    activeOperations,
    provisoes,
  };
}

export async function getInvestorStatement(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      investments: {
        orderBy: { createdAt: "asc" },
        include: { operation: true },
      },
    },
  });

  if (!user) return null;

  // Data real do rendimento: fechamento do último ciclo concluído da operação.
  const operationIds = [...new Set(user.investments.map((inv) => inv.operationId))];
  const completedCycles = operationIds.length
    ? await prisma.operationCycle.findMany({
        where: { operationId: { in: operationIds }, status: "COMPLETED" },
        select: { operationId: true, updatedAt: true },
      })
    : [];
  const lastCycleClose = new Map<string, Date>();
  for (const c of completedCycles) {
    const prev = lastCycleClose.get(c.operationId);
    if (!prev || c.updatedAt > prev) lastCycleClose.set(c.operationId, c.updatedAt);
  }

  const paidWithdrawals = await prisma.withdrawalRequest.findMany({
    where: { userId: user.id, status: "PAID" },
    orderBy: { updatedAt: "asc" },
  });

  type Lancamento = {
    id: string;
    date: Date;
    description: string;
    type: "APORTE" | "RETORNO" | "SAQUE";
    amount: number; // positivo = entra na posição; negativo = sai
    status: string;
  };

  const lancamentos: Lancamento[] = [];
  for (const inv of user.investments) {
    if (inv.status === "CANCELLED") continue;
    const code = inv.operation.operationCode;
    lancamentos.push({
      id: `${inv.id}-aporte`,
      date: inv.createdAt,
      description: `Aporte de capital — ${code}`,
      type: "APORTE",
      amount: inv.amount,
      status: inv.status,
    });
    const netReturn = inv.netReturn ?? 0;
    if (netReturn > 0) {
      lancamentos.push({
        id: `${inv.id}-retorno`,
        date: lastCycleClose.get(inv.operationId) ?? inv.updatedAt,
        description: `Rendimento líquido recebido — ${code}`,
        type: "RETORNO",
        amount: netReturn,
        status: "SETTLED",
      });
    }
  }
  for (const w of paidWithdrawals) {
    lancamentos.push({
      id: `${w.id}-saque`,
      date: w.updatedAt,
      description: `Saque via PIX — ${w.pixKey}`,
      type: "SAQUE",
      amount: -w.amount,
      status: w.status,
    });
  }

  // Saldo corrente = posição na plataforma (aportes + rendimentos − saques pagos)
  lancamentos.sort((a, b) => a.date.getTime() - b.date.getTime());
  let saldo = 0;
  const comSaldo = lancamentos.map((l) => {
    saldo += l.amount;
    return { ...l, saldo };
  });

  const totalAportado = lancamentos.filter((l) => l.type === "APORTE").reduce((s, l) => s + l.amount, 0);
  const totalRetornos = lancamentos.filter((l) => l.type === "RETORNO").reduce((s, l) => s + l.amount, 0);
  const totalSacado = lancamentos.filter((l) => l.type === "SAQUE").reduce((s, l) => s - l.amount, 0);

  return {
    lancamentos: comSaldo.reverse(), // mais recente primeiro
    totals: { totalAportado, totalRetornos, totalSacado, posicao: saldo },
  };
}

export async function getInvestorProfile(email: string) {
  const investor = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      personType: true,
      cpfCnpj: true,
      phone: true,
      bankName: true,
      bankAgency: true,
      bankAccount: true,
      pixKey: true,
      cep: true,
      street: true,
      addressNumber: true,
      complement: true,
      neighborhood: true,
      city: true,
      state: true,
      companyName: true,
      tradeName: true,
      stateRegistration: true,
      approved: true,
      createdAt: true,
      suitabilityResult: true,
      suitabilityFilledAt: true,
      isQualifiedInvestor: true,
      totpEnabled: true,
    },
  });


  if (!investor) return null;

  // Buscar investimentos confirmados no ano corrente para cálculo do limite CVM
  const investments = await prisma.investment.findMany({
    where: {
      userId: investor.id,
      status: "CONFIRMED",
      createdAt: {
        gte: new Date(new Date().getFullYear(), 0, 1),
      }
    },
    select: {
      amount: true
    }
  });

  const investedThisYear = investments.reduce((sum, inv) => sum + inv.amount, 0);

  return {
    ...investor,
    investedThisYear,
  };
}

// ==================== PORTFOLIO ====================

export async function getInvestorPortfolio(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      investments: {
        include: {
          operation: {
            include: {
              project: true,
              cycles: { orderBy: { cycleNumber: "asc" } },
            },
          },
        },
      },
    },
  });

  if (!user) return [];

  const projectMap = new Map<string, {
    project: typeof user.investments[0]["operation"]["project"];
    operations: typeof user.investments[0]["operation"][];
    totalInvested: number;
    totalReturn: number;
  }>();

  for (const inv of user.investments) {
    const pid = inv.operation.projectId;
    if (!projectMap.has(pid)) {
      projectMap.set(pid, {
        project: inv.operation.project,
        operations: [],
        totalInvested: 0,
        totalReturn: 0,
      });
    }
    const entry = projectMap.get(pid)!;
    entry.operations.push(inv.operation);
    entry.totalInvested += inv.amount;
    entry.totalReturn += inv.netReturn ?? 0;
  }

  return Array.from(projectMap.values());
}

export async function getOperationDetail(operationId: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return null;

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    include: {
      project: true,
      importCosts: true,
      cycles: {
        orderBy: { cycleNumber: "asc" },
        include: { sales: { orderBy: { saleDate: "desc" } } },
      },
      investments: { include: { user: { select: { name: true, email: true } } } },
      importLots: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!operation) return null;

  // Um investidor só pode ver o detalhe de uma operação onde ele próprio investiu, e só
  // enxerga o(s) próprio(s) investimento(s) — nomes/e-mails/contratos de outros
  // investidores da mesma operação não devem vazar aqui.
  const ownInvestments = operation.investments.filter((inv) => inv.userId === session.id);
  if (ownInvestments.length === 0) return null;

  return {
    ...operation,
    cycles: operation.cycles.map((c) => ({ ...c, sales: c.sales.map(withoutBuyer) })),
    investments: ownInvestments,
  };
}

export async function getCycleSales(cycleId: string) {
  // Server action exportada: sem esta checagem qualquer visitante podia listar vendas e compradores
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return [];
  return prisma.cycleSale.findMany({
    where: { cycleId },
    orderBy: { saleDate: "desc" },
  });
}

// ==================== ADMIN DASHBOARD ====================

export const getDashboardStats = adminAction.action(async () => {
  const [
    totalInvestors,
    totalProjects,
    totalOperations,
    investments,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "INVESTOR" } }),
    prisma.fundingProject.count(),
    prisma.fundingOperation.count(),
    prisma.investment.aggregate({ _sum: { amount: true } }),
  ]);

  const operations = await prisma.fundingOperation.findMany({
    include: {
      cycles: true,
      importCosts: true,
    },
  });

  let totalFaturamento = 0;
  for (const op of operations) {
    for (const cycle of op.cycles) {
      totalFaturamento += cycle.grossRevenue;
    }
  }

  return {
    totalInvestors,
    totalProjects,
    totalOperations,
    totalCaptado: investments._sum.amount ?? 0,
    totalFaturamento,
    operations,
  };
});

export const getProjectOptions = adminAction.action(async () => {
  const projects = await prisma.fundingProject.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return { success: true, data: projects };
});

export const getRecentProjects = adminAction.action(async () => {
  return prisma.fundingProject.findMany({
    take: 10,
    orderBy: { createdAt: "desc" },
    include: {
      operations: {
        include: {
          _count: { select: { investments: true } },
        },
      },
    },
  });
});

// ==================== ADMIN - PROJECTS ====================

const createProjectSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório."),
  description: z.string().optional(),
  productCategory: z.string().min(1, "Categoria é obrigatória."),
  maxCycles: z.coerce.number().int().min(1).optional(),
  profitSplitPct: z.coerce.number().min(0).max(1).optional(),
  payoutRule: z.string().optional(),
  riskLevel: z.enum(["BAIXO", "MEDIO", "ALTO"]).optional(),
  ownerRating: z.enum(["A", "B", "C", "D", "E"]).optional(),
});

export const createProject = adminAction
  .inputSchema(createProjectSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    const project = await prisma.fundingProject.create({
      data: {
        name: data.name,
        description: data.description || null,
        productCategory: data.productCategory,
        maxCycles: data.maxCycles || 1,
        profitSplitPct: data.profitSplitPct ?? 0.5,
        payoutRule: data.payoutRule || "AT_SETTLEMENT",
        riskLevel: data.riskLevel || "MEDIO",
        ownerRating: data.ownerRating || "C",
      },
    });

    await logAudit(session, AUDIT.PROJECT_CREATED, "FundingProject", project.id, { name: project.name });

    revalidatePath("/admin/projetos");
    revalidatePath("/admin");
    return { success: true };
  });

const updateProjectRiskRatingSchema = z.object({
  projectId: z.string().min(1),
  riskLevel: z.enum(["BAIXO", "MEDIO", "ALTO"]),
  ownerRating: z.enum(["A", "B", "C", "D", "E"]),
});

export const updateProjectRiskRating = adminAction
  .inputSchema(updateProjectRiskRatingSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    const project = await prisma.fundingProject.update({
      where: { id: data.projectId },
      data: { riskLevel: data.riskLevel, ownerRating: data.ownerRating },
    });

    await logAudit(session, AUDIT.PROJECT_RISK_RATING_UPDATED, "FundingProject", project.id, {
      riskLevel: data.riskLevel,
      ownerRating: data.ownerRating,
    });

    revalidatePath(`/admin/projetos/${data.projectId}`);
    revalidatePath("/investidor/oportunidades");
    return { success: true };
  });

const createOperationSchema = z.object({
  operationCode: z.string().min(1, "Código é obrigatório."),
  projectId: z.string().min(1, "Projeto é obrigatório."),
  totalAmount: z.coerce.number().positive("Valor total deve ser positivo."),
  minInvestment: z.coerce.number().optional(),
  modality: z.string().optional(),
  fixedRateMonthly: z.coerce.number().optional().nullable(),
  expectedMonths: z.coerce.number().int().optional(),
});

export const createOperation = adminAction
  .inputSchema(createOperationSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    const operation = await prisma.fundingOperation.create({
      data: {
        operationCode: data.operationCode,
        projectId: data.projectId,
        totalAmount: data.totalAmount,
        minInvestment: data.minInvestment || 1000,
        modality: data.modality || "PROFIT_SHARE",
        fixedRateMonthly: data.fixedRateMonthly ?? null,
        expectedMonths: data.expectedMonths || 6,
        status: "OPEN",
        openDate: new Date(),
      },
    });

    await logAudit(session, AUDIT.OPERATION_CREATED, "FundingOperation", operation.id, { operationCode: operation.operationCode });

    revalidatePath("/admin/operacoes");
    revalidatePath(`/admin/projetos/${data.projectId}`);
    revalidatePath("/admin");
    return { success: true };
  });

// ==================== ADMIN - IMPORT COSTS ====================

export async function saveImportCosts(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const operationId = formData.get("operationId") as string;
  const isActual = formData.get("isActual") === "true";

  const systemConfig = await getSystemConfig();

  const getDecimalVal = (fieldName: string, fallback: number) => {
    const raw = formData.get(fieldName) as string | null;
    return raw && raw.trim() !== "" ? parseFloat(raw) : fallback;
  };

  const data = {
    operationId,
    fobValue: parseFloat(formData.get("fobValue") as string) || 0,
    freight: parseFloat(formData.get("freight") as string) || 0,
    insurance: parseFloat(formData.get("insurance") as string) || 0,
    quantity: parseInt(formData.get("quantity") as string) || 0,
    exchangeRate: parseFloat(formData.get("exchangeRate") as string) || 0,
    iiRate: getDecimalVal("iiRate", systemConfig.iiRate),
    pisRate: getDecimalVal("pisRate", systemConfig.pisRate),
    cofinsRate: getDecimalVal("cofinsRate", systemConfig.cofinsRate),
    icmsRate: getDecimalVal("icmsRate", systemConfig.icmsRate),
    icmsFactor: parseFloat(formData.get("icmsFactor") as string) || 0.82,
    salesTaxRate: getDecimalVal("salesTaxRate", systemConfig.salesTaxRate),
    opExRate: getDecimalVal("opExRate", systemConfig.opExRate),
    siscomexFixed: parseFloat(formData.get("siscomexFixed") as string) || 154.23,
    customsOpCost: parseFloat(formData.get("customsOpCost") as string) || 0,
    sellingPrice: formData.get("sellingPrice")
      ? parseFloat(formData.get("sellingPrice") as string)
      : null,
    isActual,
  };

  await prisma.importCostEntry.create({ data });

  const costParams: ImportCostParams = {
    fobValue: data.fobValue,
    freight: data.freight,
    insurance: data.insurance,
    quantity: data.quantity,
    exchangeRate: data.exchangeRate,
    iiRate: data.iiRate,
    pisRate: data.pisRate,
    cofinsRate: data.cofinsRate,
    icmsRate: data.icmsRate,
    icmsFactor: data.icmsFactor,
    siscomexFixed: data.siscomexFixed,
    customsOpCost: data.customsOpCost,
    salesTaxRate: data.salesTaxRate,
    opExRate: data.opExRate,
  };

  const result = calcNationalization(costParams);
  revalidatePath("/admin/operacoes");
  return { success: true, calculation: result };
}

// ==================== ADMIN - INVESTORS ====================

export const getInvestorsList = adminAction.action(async () => {
  return prisma.user.findMany({
    where: { role: "INVESTOR" },
    include: {
      _count: { select: { investments: true, kycDocuments: true } },
      investments: { select: { amount: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
});

export async function getInvestorKyc(userId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { kycDocuments: { orderBy: { createdAt: "desc" } } },
  });
  if (!user) return null;

  // KYC+: se for PJ, confronta os dados cadastrados com a Receita (BrasilAPI) e
  // sinaliza divergencias para o admin revisar antes de aprovar.
  let cnpjCheck: {
    apiCompanyName: string;
    apiSituacaoCadastral: string;
    companyNameMatches: boolean;
  } | null = null;

  if (user.personType === "PJ" && user.cpfCnpj) {
    const res = await lookupCnpj(user.cpfCnpj);
    if (res.data) {
      const normalize = (s: string) => s.trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      cnpjCheck = {
        apiCompanyName: res.data.companyName,
        apiSituacaoCadastral: res.data.situacaoCadastral,
        companyNameMatches: !!user.companyName && normalize(user.companyName) === normalize(res.data.companyName),
      };
    }
  }

  return { ...user, cnpjCheck };
}

export const approveKyc = adminAction
  .inputSchema(z.object({ documentId: z.string().min(1), reviewNote: z.string().optional() }))
  .action(async ({ parsedInput: { documentId, reviewNote }, ctx: { session } }) => {
    const doc = await prisma.kycDocument.update({
      where: { id: documentId },
      data: { status: "APPROVED", reviewNote: reviewNote || null },
    });
    await prisma.user.update({
      where: { id: doc.userId },
      data: { approved: true },
    });

    await notify(
      doc.userId,
      "KYC Aprovado",
      "Seus documentos de verificação foram aprovados! Agora você pode realizar aportes na plataforma.",
      "INFO",
      "notifyDocuments"
    );

    await logAudit(session, AUDIT.KYC_APPROVED, "KycDocument", documentId, { docType: doc.docType, userId: doc.userId });

    return { success: true };
  });

export const rejectKyc = adminAction
  .inputSchema(z.object({
    documentId: z.string().min(1),
    reviewNote: z.string().min(1, "O motivo da rejeição é obrigatório."),
  }))
  .action(async ({ parsedInput: { documentId, reviewNote }, ctx: { session } }) => {
    const doc = await prisma.kycDocument.update({
      where: { id: documentId },
      data: { status: "REJECTED", reviewNote },
    });

    await notify(
      doc.userId,
      "Documento KYC Rejeitado",
      `Um dos seus documentos de verificação foi rejeitado.${reviewNote ? ` Motivo: ${reviewNote}` : ""} Por favor, envie novamente.`,
      "INFO",
      "notifyDocuments"
    );

    await logAudit(session, AUDIT.KYC_REJECTED, "KycDocument", documentId, { docType: doc.docType, userId: doc.userId, reviewNote });

    return { success: true };
  });


// ==================== ADMIN - OPERATIONS ====================

export const getOperationsList = adminAction.action(async () => {
  return prisma.fundingOperation.findMany({
    include: {
      project: true,
      importCosts: true,
      _count: { select: { investments: true, cycles: true } },
    },
    orderBy: { createdAt: "desc" },
  });
});

export async function updateOperationStatus(operationId: string, status: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const before = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    include: { project: { select: { name: true } } },
  });

  // Documentação obrigatória de cada fase (Projetos → Documentação)
  const required = requiredDocsFor(status);
  if (before && required.length > 0) {
    const ops = await prisma.fundingOperation.findMany({ where: { projectId: before.projectId }, select: { id: true } });
    const present = await prisma.document.findMany({
      where: {
        category: { in: required.map((r) => r.key) },
        OR: [{ projectId: before.projectId }, { operationId: { in: ops.map((o) => o.id) } }],
      },
      select: { category: true },
    });
    const missing = required.filter((r) => !present.some((p) => p.category === r.key));
    if (missing.length > 0) {
      return { error: `Falta anexar na documentação do projeto: ${missing.map((m) => m.label).join(", ")}.` };
    }
  }

  await prisma.fundingOperation.update({
    where: { id: operationId },
    data: { status },
  });

  // Abertura de captacao: avisa investidores que optaram por essa notificacao
  const justOpened = before && !["OPEN", "FUNDING"].includes(before.status) && ["OPEN", "FUNDING"].includes(status);
  if (justOpened) {
    const interested = await prisma.user.findMany({
      where: { role: "INVESTOR", notifyOpportunities: true },
      select: { id: true },
    });
    if (interested.length > 0) {
      await prisma.notification.createMany({
        data: interested.map((u) => ({
          userId: u.id,
          title: "Nova oportunidade aberta",
          message: `A operação ${before?.operationCode} (${before?.project.name}) está aberta para aportes.`,
          type: "INFO",
        })),
      });
    }
  }

  await logAudit(session, AUDIT.OPERATION_STATUS_CHANGED, "FundingOperation", operationId, {
    from: before?.status,
    to: status,
    operationCode: before?.operationCode,
  });

  revalidatePath("/admin/operacoes");
  revalidatePath("/admin");
  revalidatePath("/investidor/oportunidades");
  return { success: true };
}

// ==================== CALCULATIONS (Server-side wrappers) ====================

export async function simulateFixedReturn(formData: FormData) {
  const principal = parseFloat(formData.get("principal") as string);
  const rate = parseFloat(formData.get("rate") as string);
  const days = parseInt(formData.get("days") as string);

  return calcFixedReturn({ principal, fixedRateMonthly: rate, days });
}

export async function simulateImportCost(formData: FormData) {
  const params: ImportCostParams = {
    fobValue: parseFloat(formData.get("fobValue") as string),
    freight: parseFloat(formData.get("freight") as string),
    insurance: parseFloat(formData.get("insurance") as string),
    quantity: parseInt(formData.get("quantity") as string),
    exchangeRate: parseFloat(formData.get("exchangeRate") as string),
    iiRate: parseFloat(formData.get("iiRate") as string) || 0.18,
    pisRate: parseFloat(formData.get("pisRate") as string) || 0.021,
    cofinsRate: parseFloat(formData.get("cofinsRate") as string) || 0.0965,
    icmsRate: parseFloat(formData.get("icmsRate") as string) || 0.18,
    icmsFactor: parseFloat(formData.get("icmsFactor") as string) || 0.82,
    siscomexFixed: parseFloat(formData.get("siscomexFixed") as string) || 154.23,
    customsOpCost: parseFloat(formData.get("customsOpCost") as string) || 0,
    salesTaxRate: parseFloat(formData.get("salesTaxRate") as string) || 0.08,
    opExRate: parseFloat(formData.get("opExRate") as string) || 0.15,
  };

  return calcNationalization(params);
}

// ==================== SYSTEM CONFIGS & SUITABILITY PERSISTENCE ====================

export async function getSystemConfig() {
  const config = await prisma.systemConfig.findFirst({
    orderBy: { createdAt: "desc" },
  });

  if (config) return config;

  // Valores padrão/fallback (antes da primeira configuracao salva)
  return {
    iiRate: 0.18,
    pisRate: 0.021,
    cofinsRate: 0.0965,
    icmsRate: 0.18,
    salesTaxRate: 0.08,
    opExRate: 0.15,
    siscomexFixed: 154.23,
    cvmLimit: 0, // 0 = sem limite anual
    companyName: "APTRADE Importação S.A.",
    companyCnpj: null as string | null,
    supportEmail: null as string | null,
    supportPhone: null as string | null,
    sessionDurationDays: 7,
    maxLoginAttempts: 5,
    lockoutMinutes: 15,
    passwordMinLength: 6,
    maintenanceMode: false,
    maintenanceMessage: null as string | null,
    notifyAdminsOnNewWithdrawal: true,
    notifyAdminsOnPendingInvestment: true,
    investorDocCategories: '["Contrato","Comprovante","Legal","Fiscal","Outros"]',
    ownerDocCategories: '["Contrato Social","Comprovante de Endereço","Societário","Outros"]',
    updatedByName: null as string | null,
    updatedByEmail: null as string | null,
  };
}

export type SystemConfigInput = Partial<{
  iiRate: number;
  pisRate: number;
  cofinsRate: number;
  icmsRate: number;
  salesTaxRate: number;
  opExRate: number;
  siscomexFixed: number;
  cvmLimit: number;
  companyName: string;
  companyCnpj: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  sessionDurationDays: number;
  maxLoginAttempts: number;
  lockoutMinutes: number;
  passwordMinLength: number;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  notifyAdminsOnNewWithdrawal: boolean;
  notifyAdminsOnPendingInvestment: boolean;
  investorDocCategories: string;
  ownerDocCategories: string;
}>;

// Cada secao da tela de Configuracoes salva so os campos que edita; o restante
// e herdado da versao vigente, preservando o historico completo em cada snapshot.
export async function updateSystemConfig(data: SystemConfigInput) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const current = await getSystemConfig();

  await prisma.systemConfig.create({
    data: {
      iiRate: data.iiRate ?? current.iiRate,
      pisRate: data.pisRate ?? current.pisRate,
      cofinsRate: data.cofinsRate ?? current.cofinsRate,
      icmsRate: data.icmsRate ?? current.icmsRate,
      salesTaxRate: data.salesTaxRate ?? current.salesTaxRate,
      opExRate: data.opExRate ?? current.opExRate,
      siscomexFixed: data.siscomexFixed ?? current.siscomexFixed,
      cvmLimit: data.cvmLimit ?? current.cvmLimit,
      companyName: data.companyName ?? current.companyName,
      companyCnpj: data.companyCnpj ?? current.companyCnpj,
      supportEmail: data.supportEmail ?? current.supportEmail,
      supportPhone: data.supportPhone ?? current.supportPhone,
      sessionDurationDays: data.sessionDurationDays ?? current.sessionDurationDays,
      maxLoginAttempts: data.maxLoginAttempts ?? current.maxLoginAttempts,
      lockoutMinutes: data.lockoutMinutes ?? current.lockoutMinutes,
      passwordMinLength: data.passwordMinLength ?? current.passwordMinLength,
      maintenanceMode: data.maintenanceMode ?? current.maintenanceMode,
      maintenanceMessage: data.maintenanceMessage ?? current.maintenanceMessage,
      notifyAdminsOnNewWithdrawal: data.notifyAdminsOnNewWithdrawal ?? current.notifyAdminsOnNewWithdrawal,
      notifyAdminsOnPendingInvestment: data.notifyAdminsOnPendingInvestment ?? current.notifyAdminsOnPendingInvestment,
      investorDocCategories: data.investorDocCategories ?? current.investorDocCategories,
      ownerDocCategories: data.ownerDocCategories ?? current.ownerDocCategories,
      updatedByName: session.name,
      updatedByEmail: session.email,
    },
  });

  revalidatePath("/admin/configuracoes");
  return { success: true };
}

export async function getConfigHistory() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const history = await prisma.systemConfig.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return { success: true, data: history };
}

// Zona de risco: restaura todos os parametros para o padrao de fabrica.
// Continua gerando uma nova versao no historico (nada e apagado), so com
// updatedByName/Email marcando quem disparou o reset.
export async function resetSystemConfigToDefaults() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  await prisma.systemConfig.create({
    data: {
      iiRate: 0.18,
      pisRate: 0.021,
      cofinsRate: 0.0965,
      icmsRate: 0.18,
      salesTaxRate: 0.08,
      opExRate: 0.15,
      siscomexFixed: 154.23,
      cvmLimit: 0, // 0 = sem limite anual
      companyName: "APTRADE Importação S.A.",
      companyCnpj: null,
      supportEmail: null,
      supportPhone: null,
      sessionDurationDays: 7,
      maxLoginAttempts: 5,
      lockoutMinutes: 15,
      passwordMinLength: 6,
      maintenanceMode: false,
      maintenanceMessage: null,
      notifyAdminsOnNewWithdrawal: true,
      notifyAdminsOnPendingInvestment: true,
      updatedByName: session.name,
      updatedByEmail: session.email,
    },
  });

  await logAudit(session, "CONFIG_RESET_TO_DEFAULTS", "SystemConfig");

  revalidatePath("/admin/configuracoes");
  return { success: true };
}

export async function updateInvestorSuitability(suitabilityResult: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };
  
  await prisma.user.update({
    where: { id: session.id },
    data: {
      suitabilityResult,
      suitabilityFilledAt: new Date(),
    },
  });
  
  return { success: true };
}

export async function updateInvestorQualifiedStatus(isQualifiedInvestor: boolean) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  await prisma.user.update({
    where: { id: session.id },
    data: {
      isQualifiedInvestor,
    },
  });

  return { success: true };
}

// ==================== INVESTOR - OPORTUNIDADES ====================

export async function getOpenOpportunities() {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const operations = await prisma.fundingOperation.findMany({
    where: { status: { in: ["OPEN", "FUNDING"] } },
    include: {
      project: true,
      _count: { select: { investments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { isQualifiedInvestor: true },
  });

  const investedThisYear = await prisma.investment.aggregate({
    where: {
      userId: session.id,
      status: { not: "CANCELLED" },
      createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) },
    },
    _sum: { amount: true },
  });

  const systemConfig = await getSystemConfig();
  const cvmLimit = (user?.isQualifiedInvestor || !(systemConfig.cvmLimit > 0)) ? Infinity : systemConfig.cvmLimit;
  const usedLimit = investedThisYear._sum.amount ?? 0;
  const availableLimit = Math.max(0, cvmLimit - usedLimit);

  return {
    success: true,
    data: operations.map((op) => ({
      id: op.id,
      operationCode: op.operationCode,
      projectName: op.project.name,
      productCategory: op.project.productCategory,
      description: op.project.description,
      totalAmount: op.totalAmount,
      fundedAmount: op.fundedAmount,
      minInvestment: op.minInvestment,
      modality: op.modality,
      expectedMonths: op.expectedMonths,
      status: op.status,
      investorsCount: op._count.investments,
      profitSplitPct: op.project.profitSplitPct,
      riskLevel: op.project.riskLevel,
      ownerRating: op.project.ownerRating,
    })),
    availableLimit,
    isQualified: user?.isQualifiedInvestor ?? false,
  };
}

export async function getOpportunityDetail(operationId: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const operation = await prisma.fundingOperation.findUnique({
    where: { id: operationId },
    include: {
      project: { include: { owner: { select: { companyName: true, name: true } } } },
      importCosts: { where: { isActual: false }, take: 1 },
      _count: { select: { investments: true } },
    },
  });

  if (!operation) return { error: "Operação não encontrada." };

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { isQualifiedInvestor: true, approved: true, pixKey: true },
  });

  const investedThisYear = await prisma.investment.aggregate({
    where: {
      userId: session.id,
      status: { not: "CANCELLED" },
      createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) },
    },
    _sum: { amount: true },
  });

  const existingInvestment = await prisma.investment.findFirst({
    where: { userId: session.id, operationId },
  });

  const systemConfig = await getSystemConfig();
  const cvmLimit = (user?.isQualifiedInvestor || !(systemConfig.cvmLimit > 0)) ? Infinity : systemConfig.cvmLimit;
  const usedLimit = investedThisYear._sum.amount ?? 0;
  const availableLimit = Math.max(0, cvmLimit - usedLimit);
  const remainingCapacity = operation.totalAmount - operation.fundedAmount;

  return {
    success: true,
    data: {
      id: operation.id,
      operationCode: operation.operationCode,
      projectName: operation.project.name,
      projectDescription: operation.project.description,
      riskNotes: operation.project.riskNotes,
      riskLevel: operation.project.riskLevel,
      ownerRating: operation.project.ownerRating,
      projectOwner: operation.project.owner
        ? { companyName: operation.project.owner.companyName, name: operation.project.owner.name }
        : null,
      productCategory: operation.project.productCategory,
      totalAmount: operation.totalAmount,
      fundedAmount: operation.fundedAmount,
      minInvestment: operation.minInvestment,
      modality: operation.modality,
      fixedRateMonthly: operation.fixedRateMonthly,
      expectedMonths: operation.expectedMonths,
      profitSplitPct: operation.project.profitSplitPct,
      status: operation.status,
      investorsCount: operation._count.investments,
      hasEstimatedCosts: operation.importCosts.length > 0,
      userApproved: user?.approved ?? false,
      availableLimit,
      remainingCapacity,
      isQualified: user?.isQualifiedInvestor ?? false,
      alreadyInvested: existingInvestment ? existingInvestment.amount : null,
    },
  };
}

function checkRiskIncompatibility(userSuitability: string | null, projectRisk: string): boolean {
  if (!userSuitability) return true;
  const suitabilityMap: Record<string, number> = {
    "CONSERVADOR": 1,
    "MODERADO": 2,
    "ARROJADO": 3,
  };
  const riskMap: Record<string, number> = {
    "BAIXO": 1,
    "MEDIO": 2,
    "ALTO": 3,
  };
  const userLevel = suitabilityMap[userSuitability.toUpperCase()] || 1;
  const projectLevel = riskMap[projectRisk.toUpperCase()] || 2;
  return projectLevel > userLevel;
}

export const createInvestment = investorAction
  .inputSchema(
    z.object({
      operationId: z.string().min(1),
      amount: z.number().positive("Valor deve ser positivo"),
      acceptRiskWarning: z.boolean().optional(),
      // Decisão do investidor no aporte: reinvestir o rendimento a cada ciclo ou receber
      autoReinvest: z.boolean().optional(),
    })
  )
  .action(async ({ parsedInput: { operationId, amount, acceptRiskWarning, autoReinvest }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { approved: true, isQualifiedInvestor: true, suitabilityResult: true },
    });

    if (!user?.approved) return { error: "Seu cadastro precisa ser aprovado antes de investir." };

    const operation = await prisma.fundingOperation.findUnique({
      where: { id: operationId },
      include: { project: true },
    });
    if (!operation) return { error: "Operação não encontrada." };
    if (!["OPEN", "FUNDING"].includes(operation.status)) return { error: "Esta operação não está aceitando aportes." };
    if (amount < operation.minInvestment) return { error: `Aporte mínimo: R$ ${operation.minInvestment.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.` };

    // Validar compatibilidade de risco (Suitability CVM)
    const isIncompatible = checkRiskIncompatibility(user.suitabilityResult, operation.project.riskLevel);
    if (isIncompatible && !acceptRiskWarning) {
      return {
        error: "Risco incompatível",
        requiresRiskWarning: true,
        message: `O nível de risco deste projeto (${operation.project.riskLevel}) é superior ao seu perfil de risco (${user.suitabilityResult || "Não definido"}). Deseja aceitar o Termo de Ciência de Risco para prosseguir?`,
      };
    }

    const remaining = operation.totalAmount - operation.fundedAmount;
    if (amount > remaining) return { error: `Capacidade restante: R$ ${remaining.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.` };

    const investedThisYear = await prisma.investment.aggregate({
      where: {
        userId: session.id,
        status: { not: "CANCELLED" },
        createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) },
      },
      _sum: { amount: true },
    });

    const systemConfig = await getSystemConfig();
    const cvmLimit = (user.isQualifiedInvestor || !(systemConfig.cvmLimit > 0)) ? Infinity : systemConfig.cvmLimit;
    const usedLimit = investedThisYear._sum.amount ?? 0;
    if (usedLimit + amount > cvmLimit) {
      return { error: `Limite CVM excedido. Disponível: R$ ${(cvmLimit - usedLimit).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.` };
    }

    const investment = await prisma.investment.create({
      data: { userId: session.id, operationId, amount, status: "PENDING", autoReinvest: autoReinvest ?? false },
    });

    const pixData = await generatePixStatic(amount, investment.id);

    await prisma.investment.update({
      where: { id: investment.id },
      data: { pixTxid: pixData.txid },
    });

    await prisma.fundingOperation.update({
      where: { id: operationId },
      data: { fundedAmount: { increment: amount } },
    });

    if (systemConfig.notifyAdminsOnPendingInvestment) {
      await notifyAllAdmins(
        "Novo Aporte Pendente",
        `${session.name} solicitou um aporte de R$ ${amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} na operação ${operation.operationCode}. Aguardando confirmação.`,
        "INFO"
      );
    }

    await logAudit(session, "INVESTMENT_CREATED", "Investment", investment.id, {
      amount,
      acceptRiskWarning: isIncompatible ? true : undefined,
    });

    revalidatePath("/investidor/oportunidades");
    revalidatePath("/investidor/portfolio");
    revalidatePath("/investidor");
    return { success: true, data: { investmentId: investment.id, pix: pixData } };
  });


// ==================== INVESTOR - DOCUMENTOS / KYC ====================

export async function getMyDocuments() {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const [kycDocs, generalDocs] = await Promise.all([
    prisma.kycDocument.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.document.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, type: true, category: true, size: true, createdAt: true },
    }),
  ]);

  return { success: true, kycDocs, generalDocs };
}

export async function uploadMyKycDocument(data: {
  docType: string;
  base64Data: string;
  fileName: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  await prisma.kycDocument.create({
    data: {
      userId: session.id,
      docType: data.docType,
      frontPath: data.base64Data,
      status: "PENDING",
    },
  });

  revalidatePath("/investidor/documentos");
  return { success: true };
}

export async function uploadMyDocument(data: {
  name: string;
  type: string;
  category: string;
  size: string;
  base64Data: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const storageKey = `users/${session.id}/${Date.now()}-${data.name}`;
  const mimeType = data.type === "IMAGE" ? "image/jpeg" : "application/pdf";
  const buffer = Buffer.from(data.base64Data.split(",")[1] || data.base64Data, "base64");

  await uploadBuffer(storageKey, buffer, mimeType);

  await prisma.document.create({
    data: {
      name: data.name,
      type: data.type,
      category: data.category,
      size: data.size,
      storageKey,
      mimeType,
      userId: session.id,
    },
  });

  revalidatePath("/investidor/documentos");
  return { success: true };
}

export async function deleteMyDocument(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { userId: true, storageKey: true } });
  if (!doc || doc.userId !== session.id) return { error: "Documento não encontrado." };

  if (doc.storageKey) {
    await deleteObject(doc.storageKey);
  }

  await prisma.document.delete({ where: { id: documentId } });
  revalidatePath("/investidor/documentos");
  return { success: true };
}


export async function getMyDocumentContent(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { base64Data: true, storageKey: true, name: true, type: true, userId: true },
  });

  if (!doc || doc.userId !== session.id) return { error: "Documento não encontrado." };

  if (doc.storageKey) {
    const downloadUrl = await getDownloadUrl(doc.storageKey);
    return { success: true, data: { downloadUrl, name: doc.name, type: doc.type } };
  }

  return { success: true, data: { base64Data: doc.base64Data ?? undefined, name: doc.name, type: doc.type } };
}

// ==================== INVESTOR - CONTRATOS ====================

import crypto from "crypto";

// Assinatura eletronica simples (MP 2.200-2/2001, Nivel 1 do PLANO_IMPLEMENTACAO_GRATUITO.md):
// o investidor aceita o contrato JA disponibilizado pelo admin (sem baixar/assinar fora/
// reenviar) redigitando a propria senha como fator de confirmacao de identidade. O hash
// SHA-256 do arquivo original e recalculado no momento do aceite e gravado junto com
// IP/user-agent, servindo como "carimbo" de integridade verificavel a qualquer momento.
export async function signContract(investmentId: string, password: string) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const investment = await prisma.investment.findUnique({
    where: { id: investmentId },
    select: { userId: true, operationId: true, contractUrl: true, contractSignedAt: true },
  });
  if (!investment || investment.userId !== session.id) return { error: "Investimento não encontrado." };
  if (!investment.contractUrl) return { error: "Nenhum contrato disponível para assinatura ainda." };
  if (investment.contractSignedAt) return { error: "Este contrato já foi assinado." };

  const user = await prisma.user.findUnique({ where: { id: session.id }, select: { password: true } });
  if (!user) return { error: "Usuário não encontrado." };

  const validPassword = await verifyPassword(password, user.password);
  if (!validPassword) return { error: "Senha incorreta." };

  const doc = await prisma.document.findUnique({
    where: { id: investment.contractUrl },
    select: { base64Data: true, storageKey: true },
  });
  if (!doc) return { error: "Documento do contrato não encontrado." };

  const buffer = doc.storageKey
    ? await downloadBuffer(doc.storageKey)
    : Buffer.from((doc.base64Data ?? "").split(",")[1] || doc.base64Data || "", "base64");

  const contractHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
  const agent = (await headers()).get("user-agent") || "N/A";

  await prisma.investment.update({
    where: { id: investmentId },
    data: {
      contractSignedAt: new Date(),
      contractHash,
      contractSignIp: ip,
      contractSignAgent: agent,
    },
  });

  await logAudit(session, "CONTRACT_SIGNED", "Investment", investmentId, { contractHash, ip });

  revalidatePath(`/investidor/portfolio/${investment.operationId}`);
  revalidatePath("/investidor/documentos");
  return { success: true };
}

export const updateInvestmentSettings = investorAction
  .inputSchema(
    z.object({
      investmentId: z.string().min(1),
      autoReinvest: z.boolean().optional(),
      notifyTransit: z.boolean().optional(),
      autoRedeem: z.boolean().optional(),
    })
  )
  .action(async ({ parsedInput: { investmentId, ...data }, ctx: { session } }) => {
    const investment = await prisma.investment.findUnique({
      where: { id: investmentId },
      select: { userId: true, operationId: true },
    });
    if (!investment || investment.userId !== session.id) return { error: "Investimento não encontrado." };

    await prisma.investment.update({ where: { id: investmentId }, data });

    revalidatePath(`/investidor/portfolio/${investment.operationId}`);
    return { success: true };
  });

// ==================== INVESTOR - SAQUES ====================

export async function getMyWithdrawals() {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const [withdrawals, user] = await Promise.all([
    prisma.withdrawalRequest.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findUnique({
      where: { id: session.id },
      include: {
        investments: {
          where: { status: { in: ["CONFIRMED", "SETTLED"] } },
          select: { netReturn: true, amount: true, status: true },
        },
      },
    }),
  ]);

  const totalReturns = user?.investments.reduce((sum, inv) => sum + (inv.netReturn ?? 0), 0) ?? 0;
  const totalWithdrawn = withdrawals
    .filter((w) => w.status === "PAID" || w.status === "APPROVED")
    .reduce((sum, w) => sum + w.amount, 0);
  const pendingWithdrawals = withdrawals
    .filter((w) => w.status === "PENDING")
    .reduce((sum, w) => sum + w.amount, 0);
  const availableBalance = Math.max(0, totalReturns - totalWithdrawn - pendingWithdrawals);

  return {
    success: true,
    withdrawals,
    availableBalance,
    pixKey: user?.pixKey ?? null,
  };
}

export const createWithdrawalRequest = investorAction
  .inputSchema(z.object({ amount: z.number().positive("Valor deve ser positivo") }))
  .action(async ({ parsedInput: { amount }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { pixKey: true },
    });
    if (!user?.pixKey) return { error: "Cadastre uma chave PIX antes de solicitar saque." };

    const investments = await prisma.investment.findMany({
      where: { userId: session.id, status: { in: ["CONFIRMED", "SETTLED"] } },
      select: { netReturn: true },
    });
    const totalReturns = investments.reduce((sum, inv) => sum + (inv.netReturn ?? 0), 0);

    const existingWithdrawals = await prisma.withdrawalRequest.findMany({
      where: { userId: session.id, status: { in: ["PENDING", "APPROVED", "PAID"] } },
    });
    const totalWithdrawn = existingWithdrawals.reduce((sum, w) => sum + w.amount, 0);
    const available = totalReturns - totalWithdrawn;

    if (amount > available) return { error: `Saldo insuficiente. Disponível: R$ ${available.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.` };

    await prisma.withdrawalRequest.create({
      data: { userId: session.id, amount, pixKey: user.pixKey, status: "PENDING" },
    });

    const config = await getSystemConfig();
    if (config.notifyAdminsOnNewWithdrawal) {
      await notifyAllAdmins(
        "Nova solicitação de saque",
        `${session.name} solicitou um saque de R$ ${amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}. Aguardando aprovação.`,
        "INFO"
      );
    }

    revalidatePath("/investidor/saques");
    return { success: true };
  });

// ==================== PROJECT OWNER - SAQUES (REPASSE) ====================
// Espelha o fluxo de saque do investidor (WithdrawalRequest e as actions de
// aprovação do admin ja sao genericas por userId), mas a base de calculo do
// saldo disponivel e o companyShare acumulado dos ciclos fechados dos
// projetos do proprio tomador, em vez do netReturn do investidor.

export async function getMyOwnerWithdrawals() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Não autorizado." };

  const [withdrawals, user, cycles] = await Promise.all([
    prisma.withdrawalRequest.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findUnique({
      where: { id: session.id },
      select: { pixKey: true },
    }),
    prisma.operationCycle.findMany({
      where: { status: "COMPLETED", operation: { project: { ownerId: session.id } } },
      select: { companyShare: true },
    }),
  ]);

  const totalShare = cycles.reduce((sum, c) => sum + c.companyShare, 0);
  const totalWithdrawn = withdrawals
    .filter((w) => w.status === "PAID" || w.status === "APPROVED")
    .reduce((sum, w) => sum + w.amount, 0);
  const pendingWithdrawals = withdrawals
    .filter((w) => w.status === "PENDING")
    .reduce((sum, w) => sum + w.amount, 0);
  const availableBalance = Math.max(0, totalShare - totalWithdrawn - pendingWithdrawals);

  return {
    success: true,
    withdrawals,
    availableBalance,
    pixKey: user?.pixKey ?? null,
  };
}

export const createOwnerWithdrawalRequest = ownerAction
  .inputSchema(z.object({ amount: z.number().positive("Valor deve ser positivo") }))
  .action(async ({ parsedInput: { amount }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { pixKey: true },
    });
    if (!user?.pixKey) return { error: "Cadastre uma chave PIX antes de solicitar repasse." };

    const cycles = await prisma.operationCycle.findMany({
      where: { status: "COMPLETED", operation: { project: { ownerId: session.id } } },
      select: { companyShare: true },
    });
    const totalShare = cycles.reduce((sum, c) => sum + c.companyShare, 0);

    const existingWithdrawals = await prisma.withdrawalRequest.findMany({
      where: { userId: session.id, status: { in: ["PENDING", "APPROVED", "PAID"] } },
    });
    const totalWithdrawn = existingWithdrawals.reduce((sum, w) => sum + w.amount, 0);
    const available = totalShare - totalWithdrawn;

    if (amount > available) return { error: `Saldo insuficiente. Disponível: R$ ${available.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.` };

    await prisma.withdrawalRequest.create({
      data: { userId: session.id, amount, pixKey: user.pixKey, status: "PENDING" },
    });

    const config = await getSystemConfig();
    if (config.notifyAdminsOnNewWithdrawal) {
      await notifyAllAdmins(
        "Nova solicitação de repasse",
        `${session.name} solicitou um repasse de R$ ${amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}. Aguardando aprovação.`,
        "INFO"
      );
    }

    revalidatePath("/dono-projeto/saques");
    return { success: true };
  });

// ==================== INVESTOR - NOTIFICAÇÕES ====================

function isClientRole(role: string) {
  return role === "INVESTOR" || role === "PROJECT_OWNER";
}

function notificationsPathFor(role: string) {
  return role === "PROJECT_OWNER" ? "/dono-projeto/notificacoes" : "/investidor/notificacoes";
}

export async function getMyNotifications() {
  const session = await getSession();
  if (!session || !isClientRole(session.role)) return { error: "Não autorizado." };

  const notifications = await prisma.notification.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return { success: true, notifications };
}

export async function getUnreadNotificationCount() {
  const session = await getSession();
  if (!session || !isClientRole(session.role)) return 0;

  return prisma.notification.count({
    where: { userId: session.id, read: false },
  });
}

export async function markNotificationRead(notificationId: string) {
  const session = await getSession();
  if (!session || !isClientRole(session.role)) return { error: "Não autorizado." };

  await prisma.notification.updateMany({
    where: { id: notificationId, userId: session.id },
    data: { read: true },
  });

  revalidatePath(notificationsPathFor(session.role));
  return { success: true };
}

export async function markAllNotificationsRead() {
  const session = await getSession();
  if (!session || !isClientRole(session.role)) return { error: "Não autorizado." };

  await prisma.notification.updateMany({
    where: { userId: session.id, read: false },
    data: { read: true },
  });

  revalidatePath(notificationsPathFor(session.role));
  return { success: true };
}

// ==================== INVESTOR - PERFIL SELF-SERVICE ====================

export async function updateMyProfile(data: {
  phone?: string | null;
  bankName?: string | null;
  bankAgency?: string | null;
  bankAccount?: string | null;
  pixKey?: string | null;
  personType?: string;
  cpfCnpj?: string | null;
  cep?: string | null;
  street?: string | null;
  addressNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  companyName?: string | null;
  tradeName?: string | null;
  stateRegistration?: string | null;
}) {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  if (data.cpfCnpj !== undefined && !isValidCpfCnpj(data.cpfCnpj)) {
    return { error: "CPF/CNPJ inválido (dígito verificador não confere)." };
  }

  try {
    await prisma.user.update({
      where: { id: session.id },
      data,
    });
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "CPF/CNPJ ja cadastrado em outra conta." };
    return { error: "Erro ao salvar dados." };
  }

  revalidatePath("/investidor/perfil");
  return { success: true };
}

// ==================== ADMIN - GESTÃO DE APORTES ====================

// Aportes já confirmados/liquidados que ainda não receberam contrato
export async function getInvestmentsWithoutContract() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const investments = await prisma.investment.findMany({
    where: { status: { in: ["CONFIRMED", "SETTLED"] }, contractUrl: null },
    include: {
      user: { select: { id: true, name: true, email: true, cpfCnpj: true, approved: true } },
      operation: { include: { project: { select: { name: true, productCategory: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: investments };
}

export async function getPendingInvestments() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const investments = await prisma.investment.findMany({
    where: { status: "PENDING" },
    include: {
      user: { select: { id: true, name: true, email: true, cpfCnpj: true, approved: true } },
      operation: { include: { project: { select: { name: true, productCategory: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: investments };
}

export const confirmInvestment = adminAction
  .inputSchema(z.object({ investmentId: z.string().min(1) }))
  .action(async ({ parsedInput: { investmentId }, ctx: { session } }) => {
    const investment = await prisma.investment.findUnique({
      where: { id: investmentId },
      include: {
        operation: { include: { project: true } },
        user: { select: { approved: true, name: true } },
      },
    });
    if (!investment) return { error: "Investimento não encontrado." };
    if (investment.status !== "PENDING") return { error: "Investimento não está pendente." };
    if (!investment.user.approved) {
      return {
        error: `O KYC de ${investment.user.name} ainda não foi aprovado. Aprove os documentos do investidor antes de confirmar o aporte.`,
      };
    }

    const deadline = addBusinessDays(new Date(), 5);

    await prisma.investment.update({
      where: { id: investmentId },
      data: {
        status: "CONFIRMED",
        withdrawalDeadline: deadline,
      },
    });

    await notify(
      investment.userId,
      "Aporte Confirmado",
      `Seu aporte de R$ ${investment.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} na operação ${investment.operation.operationCode} (${investment.operation.project.name}) foi confirmado.`,
      "PAGAMENTO",
      "notifyTransactions"
    );

    await logAudit(session, "INVESTMENT_CONFIRMED", "Investment", investmentId, {
      amount: investment.amount,
      operationCode: investment.operation.operationCode,
    });

    revalidatePath("/admin/aportes");
    revalidatePath("/investidor/portfolio");
    revalidatePath("/investidor");
    return { success: true };
  });

export const requestInvestmentCancellation = investorAction
  .inputSchema(z.object({ investmentId: z.string().min(1) }))
  .action(async ({ parsedInput: { investmentId }, ctx: { session } }) => {
    const investment = await prisma.investment.findUnique({
      where: { id: investmentId },
      include: { operation: { include: { project: true } } },
    });

    if (!investment || investment.userId !== session.id) return { error: "Aporte não encontrado." };
    if (investment.status !== "CONFIRMED") return { error: "Apenas aportes confirmados podem ser cancelados." };

    if (!investment.withdrawalDeadline || investment.withdrawalDeadline.getTime() < Date.now()) {
      return { error: "O prazo de desistência de 5 dias úteis para este aporte já expirou." };
    }

    await prisma.investment.update({
      where: { id: investmentId },
      data: { status: "CANCELLED" },
    });

    await logAudit(session, "INVESTMENT_WITHDRAWN_BY_USER", "Investment", investmentId, {
      amount: investment.amount,
      operationCode: investment.operation.operationCode,
    });

    revalidatePath("/investidor/portfolio");
    revalidatePath("/investidor");
    return { success: true };
  });


export const cancelInvestment = adminAction
  .inputSchema(z.object({ investmentId: z.string().min(1) }))
  .action(async ({ parsedInput: { investmentId }, ctx: { session } }) => {
    const investment = await prisma.investment.findUnique({
      where: { id: investmentId },
      include: { operation: { include: { project: true } } },
    });
    if (!investment) return { error: "Investimento não encontrado." };
    if (investment.status !== "PENDING") return { error: "Investimento não está pendente." };

    await prisma.investment.update({
      where: { id: investmentId },
      data: { status: "CANCELLED" },
    });

    await prisma.fundingOperation.update({
      where: { id: investment.operationId },
      data: { fundedAmount: { decrement: investment.amount } },
    });

    await notify(
      investment.userId,
      "Aporte Cancelado",
      `Seu aporte de R$ ${investment.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} na operação ${investment.operation.operationCode} foi cancelado pelo administrador.`,
      "INFO",
      "notifyTransactions"
    );

    await logAudit(session, "INVESTMENT_CANCELLED", "Investment", investmentId, {
      amount: investment.amount,
      operationCode: investment.operation.operationCode,
    });

    revalidatePath("/admin/aportes");
    revalidatePath("/investidor/portfolio");
    return { success: true };
  });

// ==================== ADMIN - GESTÃO DE SAQUES ====================

export async function getAllWithdrawals() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const withdrawals = await prisma.withdrawalRequest.findMany({
    include: {
      user: { select: { id: true, name: true, email: true, cpfCnpj: true, role: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: withdrawals };
}

export const approveWithdrawal = adminAction
  .inputSchema(z.object({ withdrawalId: z.string().min(1) }))
  .action(async ({ parsedInput: { withdrawalId }, ctx: { session } }) => {
    const withdrawal = await prisma.withdrawalRequest.findUnique({ where: { id: withdrawalId } });
    if (!withdrawal) return { error: "Solicitação não encontrada." };
    if (withdrawal.status !== "PENDING") return { error: "Solicitação não está pendente." };

    await prisma.withdrawalRequest.update({
      where: { id: withdrawalId },
      data: { status: "APPROVED" },
    });

    await notify(
      withdrawal.userId,
      "Saque Aprovado",
      `Sua solicitação de saque de R$ ${withdrawal.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} foi aprovada e será processada em breve.`,
      "PAGAMENTO",
      "notifyTransactions"
    );

    await logAudit(session, "WITHDRAWAL_APPROVED", "WithdrawalRequest", withdrawalId, {
      amount: withdrawal.amount,
    });

    revalidatePath("/admin/saques");
    revalidatePath("/investidor/saques");
    revalidatePath("/dono-projeto/saques");
    return { success: true };
  });

export const rejectWithdrawal = adminAction
  .inputSchema(z.object({ withdrawalId: z.string().min(1), notes: z.string().optional() }))
  .action(async ({ parsedInput: { withdrawalId, notes }, ctx: { session } }) => {
    const withdrawal = await prisma.withdrawalRequest.findUnique({ where: { id: withdrawalId } });
    if (!withdrawal) return { error: "Solicitação não encontrada." };
    if (withdrawal.status !== "PENDING") return { error: "Solicitação não está pendente." };

    await prisma.withdrawalRequest.update({
      where: { id: withdrawalId },
      data: { status: "REJECTED", notes: notes || null },
    });

    await notify(
      withdrawal.userId,
      "Saque Rejeitado",
      `Sua solicitação de saque de R$ ${withdrawal.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} foi rejeitada.${notes ? ` Motivo: ${notes}` : ""}`,
      "INFO",
      "notifyTransactions"
    );

    await logAudit(session, "WITHDRAWAL_REJECTED", "WithdrawalRequest", withdrawalId, {
      amount: withdrawal.amount,
      notes: notes || null,
    });

    revalidatePath("/admin/saques");
    revalidatePath("/investidor/saques");
    revalidatePath("/dono-projeto/saques");
    return { success: true };
  });

export const markWithdrawalPaid = adminAction
  .inputSchema(z.object({ withdrawalId: z.string().min(1) }))
  .action(async ({ parsedInput: { withdrawalId }, ctx: { session } }) => {
    const withdrawal = await prisma.withdrawalRequest.findUnique({ where: { id: withdrawalId } });
    if (!withdrawal) return { error: "Solicitação não encontrada." };
    if (withdrawal.status !== "APPROVED") return { error: "Solicitação precisa estar aprovada." };

    await prisma.withdrawalRequest.update({
      where: { id: withdrawalId },
      data: { status: "PAID" },
    });

    await notify(
      withdrawal.userId,
      "Saque Pago",
      `O valor de R$ ${withdrawal.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} foi transferido para sua chave PIX (${withdrawal.pixKey}).`,
      "PAGAMENTO",
      "notifyTransactions"
    );

    await logAudit(session, "WITHDRAWAL_PAID", "WithdrawalRequest", withdrawalId, {
      amount: withdrawal.amount,
      pixKey: withdrawal.pixKey,
    });

    revalidatePath("/admin/saques");
    revalidatePath("/investidor/saques");
    revalidatePath("/dono-projeto/saques");
    return { success: true };
  });

// ==================== ADMIN - CONTRATOS ====================

export async function uploadContractForInvestor(investmentId: string, base64Data: string, fileName: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };

  const investment = await prisma.investment.findUnique({
    where: { id: investmentId },
    include: { operation: { include: { project: true } }, user: { select: { name: true } } },
  });
  if (!investment) return { error: "Investimento não encontrado." };

  const storageKey = `investments/${investmentId}/contract-${Date.now()}.pdf`;
  const mimeType = "application/pdf";
  const buffer = Buffer.from(base64Data.split(",")[1] || base64Data, "base64");

  await uploadBuffer(storageKey, buffer, mimeType);

  const doc = await prisma.document.create({
    data: {
      name: fileName || `Contrato - ${investment.operation.operationCode}`,
      type: "PDF",
      category: "Contrato",
      storageKey,
      mimeType,
      userId: investment.userId,
      operationId: investment.operationId,
    },
  });

  await prisma.investment.update({
    where: { id: investmentId },
    data: { contractUrl: doc.id },
  });


  await notify(
    investment.userId,
    "Contrato Disponível",
    `O contrato da operação ${investment.operation.operationCode} (${investment.operation.project.name}) está disponível para assinatura no seu portfólio.`,
    "INFO",
    "notifyDocuments"
  );

  revalidatePath("/admin/aportes");
  revalidatePath(`/investidor/portfolio/${investment.operationId}`);
  return { success: true };
}

export async function getContractDocument(documentId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autorizado." };

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { base64Data: true, storageKey: true, name: true, type: true, userId: true },
  });

  if (!doc) return { error: "Documento não encontrado." };

  if (session.role !== "ADMIN" && doc.userId !== session.id) {
    return { error: "Sem permissão." };
  }

  if (doc.storageKey) {
    const downloadUrl = await getDownloadUrl(doc.storageKey);
    return { success: true, data: { downloadUrl, name: doc.name, type: doc.type } };
  }

  return { success: true, data: { base64Data: doc.base64Data ?? undefined, name: doc.name, type: doc.type } };
}
