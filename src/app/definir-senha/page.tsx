import Link from "next/link";
import { validateInviteToken } from "@/lib/actions-invite";
import { DefinirSenhaForm } from "./DefinirSenhaForm";

export default async function DefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const res = token ? await validateInviteToken(token) : { error: "Convite inválido." };

  return (
    <div className="min-h-[100dvh] bg-[#03050a] flex flex-col relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-15%] w-[500px] h-[500px] rounded-full bg-[#F5C400]/[0.04] blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-15%] w-[400px] h-[400px] rounded-full bg-emerald-500/[0.03] blur-[100px] pointer-events-none" />

      <div className="flex-1 flex flex-col items-center justify-end pb-8 pt-16 px-6 relative z-10">
        <div className="relative mb-6">
          <div className="absolute -inset-4 bg-[#F5C400]/5 rounded-3xl blur-2xl" />
          <div className="relative w-16 h-16 flex items-center justify-center bg-white/[0.03] rounded-2xl border border-white/[0.06] shadow-[0_0_40px_rgba(245,196,0,0.06)]">
            <img src="/logo.png" alt="Aptrade" className="h-8 w-auto object-contain" />
          </div>
        </div>
        <h1 className="text-2xl font-black text-white tracking-tight text-center">
          APTRADE <span className="text-[#F5C400]">Funding</span>
        </h1>
        <p className="text-xs text-slate-500 mt-2 font-medium uppercase tracking-widest">
          Ativação de Acesso
        </p>
      </div>

      <div className="relative z-10 px-5 pb-8 w-full max-w-md mx-auto">
        <div className="bg-white/[0.03] backdrop-blur-xl rounded-[28px] border border-white/[0.06] p-6 shadow-[0_-10px_40px_rgba(0,0,0,0.3)]">
          {"error" in res ? (
            <div className="text-center space-y-3 py-4">
              <p className="text-sm text-red-400 font-medium">{res.error}</p>
              <Link
                href="/login"
                className="inline-block text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2 transition-colors"
              >
                Voltar para o login
              </Link>
            </div>
          ) : (
            <DefinirSenhaForm token={token as string} name={res.data.name} role={res.data.role} />
          )}
        </div>

        <div className="h-[env(safe-area-inset-bottom,0px)]" />
      </div>
    </div>
  );
}
