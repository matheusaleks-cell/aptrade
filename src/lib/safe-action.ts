import { createSafeActionClient } from "next-safe-action";
import { getSession, type SessionUser } from "@/lib/auth";

export const publicAction = createSafeActionClient({
  handleServerError: (e) => {
    console.error("[action]", e);
    return "Erro interno. Tente novamente.";
  },
});

export const authAction = publicAction.use(async ({ next }) => {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return next({ ctx: { session } });
});

const withRole = (role: SessionUser["role"]) =>
  authAction.use(async ({ next, ctx }) => {
    if (ctx.session.role !== role) throw new Error("Acesso negado");
    return next({ ctx });
  });

export const adminAction = withRole("ADMIN");
export const investorAction = withRole("INVESTOR");
export const ownerAction = withRole("PROJECT_OWNER");
