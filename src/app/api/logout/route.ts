import { clearSession, getSession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  // Descobre o papel antes de limpar a sessão para voltar ao login certo
  const session = await getSession();
  await clearSession();

  const loginPath = session?.role === "ADMIN" ? "/admin/login" : "/login";
  // Usa a própria origem da requisição: funciona em qualquer domínio/porta sem depender de variável de ambiente
  return NextResponse.redirect(new URL(loginPath, request.url), 303);
}
