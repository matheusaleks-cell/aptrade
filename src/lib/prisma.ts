import { PrismaClient } from "@/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

// Força o Next.js a invalidar o cache e recarregar o cliente Prisma atualizado
const globalForPrisma = globalThis as unknown as { prisma: InstanceType<typeof PrismaClient> };

function createPrismaClient() {
  const tursoUrl = process.env.TURSO_DATABASE_URL;
  const tursoToken = process.env.TURSO_AUTH_TOKEN;

  // Usa o banco Turso remoto se as credenciais estiverem configuradas, exceto em ambiente de testes
  if (tursoUrl && tursoToken && process.env.NODE_ENV !== "test") {
    // Usar Turso (libsql remoto)
    const adapter = new PrismaLibSql({ url: tursoUrl, authToken: tursoToken });
    return new PrismaClient({ adapter });
  }


  // Desenvolvimento local: usar better-sqlite3 (não disponível no Vercel)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("node:path");
  // Respeita DATABASE_URL quando definido (ex.: banco dedicado de testes E2E), caindo
  // para dev.db na raiz do projeto como padrão.
  const rawUrl = process.env.DATABASE_URL;
  const dbFile = rawUrl?.startsWith("file:") ? rawUrl.slice("file:".length) : "dev.db";
  const dbPath = path.resolve(process.cwd(), dbFile);
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
