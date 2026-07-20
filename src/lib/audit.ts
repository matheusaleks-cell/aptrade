import { prisma } from "./prisma";

interface Actor {
  id: string;
  name: string;
  email: string;
}

export async function logAudit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId?: string,
  details?: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
      action,
      entityType,
      entityId: entityId ?? null,
      details: details ? JSON.stringify(details) : null,
    },
  });
}

export async function getAuditLog(take: number = 100) {
  return prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });
}
