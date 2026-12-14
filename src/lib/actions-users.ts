"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { logAudit } from "./audit";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import { computeInvestorStats, computeOwnerStats } from "./user-stats";

// ==================== ADMIN - ÁREA UNIFICADA DE USUÁRIOS ====================
// Hub de visualização/gestão sobre a mesma tabela User (INVESTOR/PROJECT_OWNER/ADMIN).
// Não duplica CRUD já existente em actions-investors.ts/actions-project-owner.ts —
// a ficha 360° chama essas actions diretamente conforme o papel do usuário.

const listUsersSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(15),
  search: z.string().optional().default(""),
  role: z.enum(["ALL", "INVESTOR", "PROJECT_OWNER", "ADMIN"]).optional().default("ALL"),
});

export const getUsersAdmin = adminAction
  .inputSchema(listUsersSchema)
  .action(async ({ parsedInput: { page, limit, search, role } }) => {
    const skip = (page - 1) * limit;

    const where: any = {};
    if (role !== "ALL") where.role = role;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { cpfCnpj: { contains: search } },
        { companyName: { contains: search } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { investments: true, ownedProjects: true, documents: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      success: true,
      data: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        cpfCnpj: u.cpfCnpj,
        companyName: u.companyName,
        approved: u.approved,
        createdAt: u.createdAt,
        lockedUntil: u.lockedUntil,
        totpEnabled: u.totpEnabled,
        investmentsCount: u._count.investments,
        ownedProjectsCount: u._count.ownedProjects,
        documentsCount: u._count.documents,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  });

export const getUserProfile360 = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id } }) => {
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        investments: {
          include: {
            operation: {
              include: {
                project: true,
                importLots: { orderBy: { createdAt: "asc" } },
                cycles: {
                  orderBy: { cycleNumber: "asc" },
                  include: { sales: { orderBy: { saleDate: "desc" } } },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        ownedProjects: {
          include: {
            operations: {
              orderBy: { createdAt: "desc" },
              include: {
                importLots: { orderBy: { createdAt: "asc" } },
                cycles: {
                  orderBy: { cycleNumber: "asc" },
                  include: { sales: { orderBy: { saleDate: "desc" } } },
                },
              },
            },
          },
        },
        // Estas listas nao alimentam `stats` (soma/ROI) — diferente de investments/
        // ownedProjects acima, que precisam ficar completas para bater com os numeros
        // de getInvestorDetail/tomadores — entao podem ser limitadas com seguranca para
        // a ficha nao crescer sem limite conforme a conta envelhece.
        documents: { orderBy: { createdAt: "desc" }, take: 100 },
        kycDocuments: { orderBy: { createdAt: "desc" }, take: 50 },
        withdrawals: { orderBy: { createdAt: "desc" }, take: 100 },
        simulationsAsInvestor: {
          include: { owner: { select: { id: true, name: true } }, project: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
        simulationsAsOwner: {
          include: { investor: { select: { id: true, name: true } }, project: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
        paymentRequests: {
          include: {
            operation: { select: { id: true, operationCode: true } },
            proofDocument: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        },
        sessions: { orderBy: { createdAt: "desc" }, take: 50 },
        notifications: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });

    if (!user) return { error: "Usuário não encontrado." };

    // Auditoria cruzada: acoes que a propria pessoa realizou + acoes registradas
    // sobre entidades dela (aporte, cobranca, documento de KYC, ou o proprio User) —
    // sem isso nao existe hoje nenhuma visao de "o que aconteceu com essa pessoa".
    const relatedEntityIds = [
      user.id,
      ...user.investments.map((i) => i.id),
      ...user.paymentRequests.map((p) => p.id),
      ...user.kycDocuments.map((k) => k.id),
    ];
    const auditLog = await prisma.auditLog.findMany({
      where: {
        OR: [{ actorId: user.id }, { entityId: { in: relatedEntityIds } }],
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    let stats: Record<string, number> = {};
    if (user.role === "INVESTOR") {
      stats = computeInvestorStats(user.investments);
    } else if (user.role === "PROJECT_OWNER") {
      stats = computeOwnerStats(user.ownedProjects);
    }

    const { password, totpSecret, recoveryCodes, ...safeUser } = user;

    return { success: true, data: { ...safeUser, auditLog, stats } };
  });

export const adminRevokeUserSession = adminAction
  .inputSchema(z.object({ userId: z.string().min(1), sessionId: z.string().min(1) }))
  .action(async ({ parsedInput: { userId, sessionId }, ctx: { session } }) => {
    const target = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!target || target.userId !== userId) return { error: "Sessão não encontrada." };

    await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    await logAudit(session, "SESSION_REVOKED_BY_ADMIN", "Session", sessionId, { userId });

    revalidatePath(`/admin/usuarios/${userId}`);
    return { success: true };
  });

// Gera uma nova senha provisória (e o usuário, se a conta ainda não tiver um) e obriga a
// troca no próximo acesso. Encerra as sessões abertas da conta. Vale para qualquer papel.
export const adminGenerateTempPassword = adminAction
  .inputSchema(z.object({ userId: z.string().min(1) }))
  .action(async ({ parsedInput: { userId }, ctx: { session } }) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true, username: true, companyName: true },
    });
    if (!user) return { error: "Usuário não encontrado." };

    const { generateUniqueUsername, generateTempPassword } = await import("./credentials");
    const { hashPassword } = await import("./auth");
    const username = user.username ?? (await generateUniqueUsername(user.name));
    const tempPassword = generateTempPassword();

    await prisma.user.update({
      where: { id: userId },
      data: {
        username,
        password: await hashPassword(tempPassword),
        mustChangePassword: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
    await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await logAudit(session, "TEMP_PASSWORD_GENERATED", "User", userId, { username });

    revalidatePath(`/admin/usuarios/${userId}`);
    const roleLabel = user.role === "ADMIN" ? "Administrador" : user.role === "PROJECT_OWNER" ? "Tomador" : "Investidor";
    return {
      success: true,
      data: { role: roleLabel, name: user.companyName || user.name, username, tempPassword },
    };
  });
