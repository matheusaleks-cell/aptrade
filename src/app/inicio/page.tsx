import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

// Ponto de entrada do app instalado (PWA): leva cada perfil para a sua área.
export default async function InicioPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "ADMIN") redirect("/admin");
  if (session.role === "PROJECT_OWNER") redirect("/dono-projeto");
  redirect("/investidor");
}
