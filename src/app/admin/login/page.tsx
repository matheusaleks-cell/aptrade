"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginAdmin, completeLoginAdminWithTotp } from "@/lib/actions";
import Link from "next/link";
import {
  Mail,
  Lock,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  BarChart3,
  Ship,
  KeyRound,
  Info,
} from "lucide-react";

const inputClass =
  "w-full h-12 pl-11 pr-4 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:outline-none focus:border-[#F5C400] focus:ring-4 focus:ring-[#F5C400]/20";

const primaryButtonClass =
  "w-full h-12 rounded-xl bg-[#F5C400] text-[#0B1020] text-sm font-bold tracking-wide shadow-sm transition hover:bg-[#E6B800] hover:shadow-md active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [pendingToken, setPendingToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const formData = new FormData(e.currentTarget);
      const result = await loginAdmin(formData);
      if (result?.error) {
        setError(result.error);
        setLoading(false);
      } else if (result?.requiresTotp) {
        setRequiresTotp(true);
        setPendingToken(result.pendingToken);
        setLoading(false);
      } else if (result?.redirectUrl) {
        router.push(result.redirectUrl);
      }
    } catch (err: any) {
      console.error("Erro no login do admin:", err);
      setError("Ocorreu um erro ao conectar ao servidor. Verifique sua conexão e tente novamente.");
      setLoading(false);
    }
  }

  async function handleTotpSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await completeLoginAdminWithTotp(pendingToken, totpCode);
      if (result?.error) {
        setError(result.error);
        setLoading(false);
      } else if (result?.redirectUrl) {
        router.push(result.redirectUrl);
      }
    } catch (err: any) {
      console.error("Erro ao completar login admin com TOTP:", err);
      setError("Código incorreto ou sessão expirada.");
      setLoading(false);
    }
  }

  function fillDemo() {
    const form = document.getElementById("admin-login-form") as HTMLFormElement;
    (form.elements.namedItem("email") as HTMLInputElement).value = "admin@aptrade.com.br";
    (form.elements.namedItem("password") as HTMLInputElement).value = "admin123";
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white font-sans">
      {/* Coluna da imagem */}
      <aside className="relative h-48 sm:h-60 lg:h-auto lg:min-h-screen lg:w-[55%] xl:w-[58%] overflow-hidden bg-[#0B1020]">
        <img
          src="/login-bg.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-[42%_center]"
        />
        {/* Gradientes só nas bordas para manter a foto visível e o texto legível */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1020]/70 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/95 via-[#0B1020]/45 to-transparent" />

        <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-8 lg:p-12">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Aptrade Comércio Exterior" className="h-10 lg:h-12 w-auto object-contain" />
            <span className="hidden sm:inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-sm">
              Administração
            </span>
          </div>

          <div className="hidden lg:block max-w-xl space-y-6">
            <div className="space-y-3">
              <h2 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight text-white">
                Gestão completa das suas operações de importação.
              </h2>
              <p className="text-base leading-relaxed text-slate-200/90">
                Acompanhe captação, lotes, vendas e rentabilidade em um só painel.
              </p>
            </div>
            <ul className="grid grid-cols-1 xl:grid-cols-3 gap-3">
              {[
                { icon: BarChart3, label: "Captação e margens em tempo real" },
                { icon: Ship, label: "Lotes e custos de importação" },
                { icon: ShieldCheck, label: "Auditoria e conformidade" },
              ].map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-3 text-xs font-medium text-white backdrop-blur-md"
                >
                  <Icon size={16} className="shrink-0 text-[#F5C400]" />
                  {label}
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-300/70">&copy; {new Date().getFullYear()} Aptrade Comércio Exterior</p>
          </div>
        </div>
      </aside>

      {/* Coluna do formulário */}
      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C400]/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#8A6D00]">
              <ShieldCheck size={12} />
              Área restrita
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              {requiresTotp ? "Verificação em duas etapas" : "Bem-vindo de volta"}
            </h1>
            <p className="text-sm text-slate-500">
              {requiresTotp
                ? "Digite o código de 6 dígitos do seu aplicativo autenticador ou um código de recuperação."
                : "Entre com suas credenciais para acessar o painel administrativo."}
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <Info size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {requiresTotp ? (
            <form onSubmit={handleTotpSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="totpCode" className="block text-sm font-semibold text-slate-700">
                  Código de segurança
                </label>
                <div className="relative">
                  <KeyRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="totpCode"
                    name="totpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    maxLength={8}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className={`${inputClass} font-mono tracking-[0.4em]`}
                    placeholder="000000"
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Confirmando..." : "Confirmar código"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRequiresTotp(false);
                  setPendingToken("");
                  setTotpCode("");
                  setError("");
                }}
                className="flex w-full items-center justify-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800 cursor-pointer"
              >
                <ArrowLeft size={14} />
                Voltar para o login
              </button>
            </form>
          ) : (
            <form id="admin-login-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-sm font-semibold text-slate-700">
                  Usuário ou e-mail
                </label>
                <div className="relative">
                  <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    className={inputClass}
                    placeholder="nome.sobrenome ou e-mail"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700">
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotHelp((v) => !v)}
                    className="text-xs font-semibold text-[#8A6D00] transition hover:text-[#5C4900] cursor-pointer"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <div className="relative">
                  <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    className={`${inputClass} pr-12`}
                    placeholder="Digite sua senha"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {showForgotHelp && (
                  <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
                    Peça a outro administrador para redefinir sua senha em Usuários → sua ficha → Resetar Senha.
                  </p>
                )}
              </div>

              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Entrando..." : "Entrar"}
              </button>

              {process.env.NODE_ENV !== "production" && (
                <button
                  type="button"
                  onClick={fillDemo}
                  className="w-full h-11 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-500 transition hover:border-[#F5C400] hover:text-slate-800 cursor-pointer"
                >
                  Preencher dados de demonstração
                </button>
              )}
            </form>
          )}

          <div className="mt-10 flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
            <Link href="/login" className="inline-flex items-center gap-1.5 font-medium transition hover:text-slate-900">
              <ArrowLeft size={14} />
              Área do investidor
            </Link>
            <span className="inline-flex items-center gap-1.5">
              <Lock size={12} className="text-emerald-600" />
              Conexão segura
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
