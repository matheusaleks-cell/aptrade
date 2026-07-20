import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "./lib/auth";
import { prisma } from "./lib/prisma";

// Conta usada pelo botao "Preencher dados de demonstracao" da tela /admin/login (so
// exibido fora de producao). Fica isenta do enforcement de 2FA abaixo para nao ficar
// sendo redirecionada para /admin/seguranca a cada login de demonstracao.
const DEMO_ADMIN_EMAIL = "admin@aptrade.com.br";

// Proxy roda no runtime Node.js nesta versao do Next.js (v16+), entao pode consultar o
// banco diretamente aqui — usado para exigir 2FA de contas ADMIN antes de liberar o
// resto do painel (Fase 5 do PLANO_IMPLEMENTACAO_GRATUITO.md).
export async function proxy(request: NextRequest) {
  const token = request.cookies.get("aptrade-token")?.value;
  const { pathname } = request.nextUrl;

  if (pathname === "/login" || pathname === "/admin/login") {
    return NextResponse.next();
  }

  if (pathname.startsWith("/investidor") && !token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin") && !token) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/seguranca") && token) {
    const payload = verifyToken(token);
    const isDemoAdmin = process.env.NODE_ENV !== "production" && payload?.email === DEMO_ADMIN_EMAIL;

    if (payload?.role === "ADMIN" && !isDemoAdmin) {
      const admin = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { totpEnabled: true },
      });
      if (admin && !admin.totpEnabled) {
        return NextResponse.redirect(new URL("/admin/seguranca", request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/investidor/:path*", "/admin/:path*"],
};
