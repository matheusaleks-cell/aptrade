"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setPasswordFromInvite } from "@/lib/actions-invite";
import { Lock, Eye, EyeOff, ArrowRight } from "lucide-react";

export function DefinirSenhaForm({ token, name, role }: { token: string; name: string; role: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setLoading(true);
    const res = await setPasswordFromInvite(token, password);
    setLoading(false);

    if ("error" in res) {
      setError(res.error);
      return;
    }

    router.push(res.data.role === "PROJECT_OWNER" ? "/dono-projeto" : "/investidor");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="text-center space-y-1.5 mb-4">
        <h2 className="text-sm font-bold text-white">Bem-vindo(a), {name}</h2>
        <p className="text-xs text-slate-400">
          Defina uma senha para acessar {role === "PROJECT_OWNER" ? "o portal do tomador" : "sua área do investidor"}.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-xs font-medium text-center">
          {error}
        </div>
      )}

      <div>
        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">
          Nova senha
        </label>
        <div className="relative">
          <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type={showPassword ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full pl-11 pr-12 py-3.5 bg-white/[0.03] border border-white/[0.08] rounded-2xl text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#F5C400]/40 focus:ring-1 focus:ring-[#F5C400]/20 transition-all"
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors p-0.5"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">
          Confirmar senha
        </label>
        <div className="relative">
          <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type={showPassword ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full pl-11 pr-4 py-3.5 bg-white/[0.03] border border-white/[0.08] rounded-2xl text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#F5C400]/40 focus:ring-1 focus:ring-[#F5C400]/20 transition-all"
            placeholder="••••••••"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-[#F5C400] to-[#DF9A00] text-black font-bold text-sm rounded-2xl transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-[0_4px_20px_rgba(245,196,0,0.15)] mt-2"
      >
        {loading ? (
          <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
        ) : (
          <>Definir senha e entrar <ArrowRight size={16} /></>
        )}
      </button>
    </form>
  );
}
