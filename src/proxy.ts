import { NextRequest, NextResponse } from "next/server";

// Enforcement obrigatorio de 2FA para ADMIN (redirect para /admin/seguranca sem TOTP)
// desativado deliberadamente enquanto o ambiente e de teste — /admin/seguranca continua
// disponivel para quem quiser ativar por conta propria. Ver CONTEXTO_PROJETO.md.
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/investidor/:path*", "/admin/:path*"],
};
