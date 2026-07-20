import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "node",
    globals: true,
    // e2e/ roda via Playwright (npm run test:e2e), nao via Vitest.
    exclude: ["**/node_modules/**", "**/e2e/**"],
  },
});
