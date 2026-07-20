import * as Sentry from "@sentry/nextjs";

// Sem instrumentation.ts, os arquivos sentry.server.config.ts/sentry.edge.config.ts
// nunca sao carregados pelo Next.js — este e o hook oficial do App Router para isso.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
