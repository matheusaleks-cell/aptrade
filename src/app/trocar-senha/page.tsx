import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSystemConfig } from "@/lib/actions";
import { TrocarSenhaForm } from "./TrocarSenhaForm";

export const metadata = { title: "Criar sua senha · Aptrade" };

export default async function TrocarSenhaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const config = await getSystemConfig();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10 font-sans">
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-center rounded-xl bg-[#0B1020] py-4">
          <img src="/logo.png" alt="Aptrade Comércio Exterior" className="h-10 w-auto" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Crie sua senha</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Olá, {session.name.split(" ")[0]}! Você entrou com uma senha provisória. Para continuar, defina a sua senha
          definitiva.
        </p>
        <TrocarSenhaForm minLength={config.passwordMinLength} />
      </div>
    </div>
  );
}
