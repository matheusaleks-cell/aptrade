import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";
import { withSentryConfig } from "@sentry/nextjs";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  serverExternalPackages: ["better-sqlite3"],
  // Anexos da documentação (invoices, DI, contratos) chegam em base64 via server action
  experimental: {
    serverActions: { bodySizeLimit: "20mb" },
  },
};

export default withSentryConfig(withSerwist(nextConfig), {
  silent: true,
  // Sem SENTRY_ORG/SENTRY_PROJECT/SENTRY_AUTH_TOKEN configurados, o upload de
  // source maps e desabilitado automaticamente pelo plugin — build local nao quebra.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  widenClientFileUpload: true,
  disableLogger: true,
});
