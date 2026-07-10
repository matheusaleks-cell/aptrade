import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getMyNotifications } from "@/lib/actions";
import { NotificacoesClient } from "@/components/NotificacoesClient";

export default async function TomadorNotificacoesPage() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") redirect("/login");

  const result = await getMyNotifications();
  if ("error" in result) redirect("/login");

  return (
    <div className="space-y-6 pb-12 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Notificações</h1>
        <p className="text-sm text-slate-400 mt-1">
          Acompanhe atualizações do seu cadastro e do andamento do projeto
        </p>
      </div>

      <NotificacoesClient notifications={result.notifications} />
    </div>
  );
}
