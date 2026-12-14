import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { resolve } from "path";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "node",
    globals: true,
    // e2e/ roda via Playwright (npm run test:e2e), nao via Vitest.
    exclude: ["**/node_modules/**", "**/e2e/**"],
    // O banco de teste precisa ser definido aqui, antes de qualquer import:
    // os imports do arquivo de teste sao "hoisted" e criavam o client Prisma
    // com o DATABASE_URL do .env (dev.db), fazendo os testes apagarem o banco local.
    env: {
      DATABASE_URL: `file:${resolve(__dirname, "test.db")}`,
    },
  },
});
