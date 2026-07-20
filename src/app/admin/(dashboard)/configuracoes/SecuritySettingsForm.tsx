"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Clock, ShieldAlert, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";

const securitySchema = z.object({
  sessionDurationDays: z.number().int().min(1, "Mínimo 1 dia").max(90, "Máximo 90 dias"),
  maxLoginAttempts: z.number().int().min(3, "Mínimo 3 tentativas").max(20, "Máximo 20 tentativas"),
  lockoutMinutes: z.number().int().min(1, "Mínimo 1 minuto").max(1440, "Máximo 1440 minutos (24h)"),
  passwordMinLength: z.number().int().min(4, "Mínimo 4 caracteres").max(32, "Máximo 32 caracteres"),
});

type SecurityValues = z.infer<typeof securitySchema>;

interface SecuritySettingsFormProps {
  initialConfig: {
    sessionDurationDays: number;
    maxLoginAttempts: number;
    lockoutMinutes: number;
    passwordMinLength: number;
  };
}

export function SecuritySettingsForm({ initialConfig }: SecuritySettingsFormProps) {
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SecurityValues>({
    resolver: zodResolver(securitySchema),
    defaultValues: initialConfig,
  });

  const onSubmit = async (data: SecurityValues) => {
    setLoading(true);
    setSuccessMsg(false);
    const res = await updateSystemConfig(data);
    setLoading(false);
    if (res && "error" in res && res.error) {
      alert(`Erro ao salvar: ${res.error}`);
      return;
    }
    setSuccessMsg(true);
    setTimeout(() => setSuccessMsg(false), 4000);
  };

  const inputClass =
    "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 font-medium focus:bg-white focus:outline-none focus:border-[#DF9A00] transition-all";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-2";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {successMsg && (
        <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-semibold">
          <CheckCircle size={16} />
          Configurações de segurança salvas com sucesso!
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
            <Clock size={18} className="text-[#DF9A00]" />
            <h3 className="text-sm font-semibold text-gray-800">Sessão</h3>
          </div>
          <p className="text-xs text-gray-500 mb-5 leading-relaxed">
            Por quanto tempo um login permanece válido antes de exigir autenticação novamente. Aplicado a partir do próximo login — sessões já abertas mantêm a duração vigente no momento em que o usuário entrou.
          </p>
          <label className={labelClass}>Duração da Sessão (dias)</label>
          <input type="number" {...register("sessionDurationDays", { valueAsNumber: true })} className={inputClass} />
          {errors.sessionDurationDays && <p className="mt-1 text-xs text-red-500 font-medium">{errors.sessionDurationDays.message}</p>}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
            <ShieldAlert size={18} className="text-[#DF9A00]" />
            <h3 className="text-sm font-semibold text-gray-800">Bloqueio por Tentativas</h3>
          </div>
          <p className="text-xs text-gray-500 mb-5 leading-relaxed">
            Protege contas contra tentativas repetidas de adivinhação de senha (força bruta). Após o limite, a conta fica temporariamente bloqueada.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Tentativas Máximas</label>
              <input type="number" {...register("maxLoginAttempts", { valueAsNumber: true })} className={inputClass} />
              {errors.maxLoginAttempts && <p className="mt-1 text-xs text-red-500 font-medium">{errors.maxLoginAttempts.message}</p>}
            </div>
            <div>
              <label className={labelClass}>Bloqueio (minutos)</label>
              <input type="number" {...register("lockoutMinutes", { valueAsNumber: true })} className={inputClass} />
              {errors.lockoutMinutes && <p className="mt-1 text-xs text-red-500 font-medium">{errors.lockoutMinutes.message}</p>}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
            <KeyRound size={18} className="text-[#DF9A00]" />
            <h3 className="text-sm font-semibold text-gray-800">Política de Senha</h3>
          </div>
          <p className="text-xs text-gray-500 mb-5 leading-relaxed">
            Tamanho mínimo exigido para senhas novas ou alteradas — investidores, tomadores e contas criadas pelo admin.
          </p>
          <div className="max-w-xs">
            <label className={labelClass}>Tamanho Mínimo (caracteres)</label>
            <input type="number" {...register("passwordMinLength", { valueAsNumber: true })} className={inputClass} />
            {errors.passwordMinLength && <p className="mt-1 text-xs text-red-500 font-medium">{errors.passwordMinLength.message}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          {loading ? "Gravando..." : "Salvar Segurança"}
        </button>
      </div>
    </form>
  );
}
