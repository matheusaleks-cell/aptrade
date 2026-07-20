import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "./lib/auth";
import { prisma } from "./lib/prisma";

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
    if (payload?.role === "ADMIN") {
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
