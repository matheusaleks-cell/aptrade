import "dotenv/config";
import { defineConfig } from "prisma/config";

// A CLI do Prisma (migrate/db push/generate) não fala o protocolo libsql:// do Turso
// diretamente — apenas o driver adapter em runtime (src/lib/prisma.ts) consegue.
// Por isso a URL usada aqui é sempre o banco local, mesmo com TURSO_DATABASE_URL definido.
const databaseUrl = process.env.DATABASE_URL || "file:./dev.db";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});
