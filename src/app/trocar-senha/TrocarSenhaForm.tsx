"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, KeyRound, Loader2, Info, Eye, EyeOff } from "lucide-react";
import { updateMyPassword } from "@/lib/actions";

const inputClass =
  "w-full h-12 pl-11 pr-11 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:outline-none focus:border-[#F5C400] focus:ring-4 focus:ring-[#F5C400]/20";

export function TrocarSenhaForm({ minLength }: { minLength: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const newPass = String(form.get("newPassword") || "");
    if (newPass !== String(form.get("confirmPassword") || "")) {
      setError("A confirmação não confere com a nova senha.");
      return;
    }
    setLoading(true);
    const res = await updateMyPassword(form);
    if (res?.error) {
      setError(res.error);
      setLoading(false);
      return;
    }
    router.replace(res?.redirectUrl || "/");
  }

  const toggle = (
    <button
      type="button"
      onClick={() => setShow((v) => !v)}
      aria-label={show ? "Ocultar senhas" : "Mostrar senhas"}
      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
    >
      {show ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="currentPassword" className="block text-sm font-semibold text-slate-700">Senha provisória</label>
        <div className="relative">
          <KeyRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input id="currentPassword" name="currentPassword" type={show ? "text" : "password"} required autoComplete="current-password" className={inputClass} placeholder="A senha que você recebeu" />
          {toggle}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="newPassword" className="block text-sm font-semibold text-slate-700">Nova senha</label>
        <div className="relative">
          <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input id="newPassword" name="newPassword" type={show ? "text" : "password"} required minLength={minLength} autoComplete="new-password" className={inputClass} placeholder={`Mínimo de ${minLength} caracteres`} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="block text-sm font-semibold text-slate-700">Confirme a nova senha</label>
        <div className="relative">
          <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input id="confirmPassword" name="confirmPassword" type={show ? "text" : "password"} required minLength={minLength} autoComplete="new-password" className={inputClass} placeholder="Repita a nova senha" />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full h-12 rounded-xl bg-[#F5C400] text-[#0B1020] text-sm font-bold shadow-sm transition hover:bg-[#E6B800] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
      >
        {loading && <Loader2 size={16} className="animate-spin" />}
        {loading ? "Salvando..." : "Salvar e entrar"}
      </button>
    </form>
  );
}
