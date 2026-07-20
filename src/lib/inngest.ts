import { Inngest } from "inngest";

// Client separado do route.ts: route handlers do App Router só podem exportar os
// métodos HTTP (GET/POST/etc.) e algumas config keys — qualquer outro export
// (como este client) quebra a validação de tipos do Next.js em build.
export const inngest = new Inngest({ id: "aptrade-app" });
