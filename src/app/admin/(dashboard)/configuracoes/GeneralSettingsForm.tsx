"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";

const generalSchema = z.object({
  companyName: z.string().min(1, "Informe o nome da empresa"),
  companyCnpj: z.string().optional(),
  supportEmail: z.string().email("E-mail inválido").optional().or(z.literal("")),
  supportPhone: z.string().optional(),
});

type GeneralValues = z.infer<typeof generalSchema>;

interface GeneralSettingsFormProps {
  initialConfig: {
    companyName: string;
    companyCnpj: string | null;
    supportEmail: string | null;
    supportPhone: string | null;
  };
}

export function GeneralSettingsForm({ initialConfig }: GeneralSettingsFormProps) {
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<GeneralValues>({
    resolver: zodResolver(generalSchema),
    defaultValues: {
      companyName: initialConfig.companyName,
      companyCnpj: initialConfig.companyCnpj ?? "",
      supportEmail: initialConfig.supportEmail ?? "",
      supportPhone: initialConfig.supportPhone ?? "",
    },
  });

  const onSubmit = async (data: GeneralValues) => {
    setLoading(true);
    setSuccessMsg(false);

    const res = await updateSystemConfig({
      companyName: data.companyName,
      companyCnpj: data.companyCnpj || null,
      supportEmail: data.supportEmail || null,
      supportPhone: data.supportPhone || null,
    });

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
          Dados da empresa salvos com sucesso!
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
          <Building2 size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Identidade da Empresa</h3>
        </div>
        <p className="text-xs text-gray-500 mb-6 leading-relaxed">
          Usados nos relatórios e propostas gerados pelo sistema (simulações, extratos) para reforçar a natureza da empresa como prestadora de serviços.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label className={labelClass}>Razão Social</label>
            <input {...register("companyName")} className={inputClass} />
            {errors.companyName && <p className="mt-1 text-xs text-red-500 font-medium">{errors.companyName.message}</p>}
          </div>
          <div>
            <label className={labelClass}>CNPJ</label>
            <input {...register("companyCnpj")} placeholder="00.000.000/0001-00" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Telefone de Suporte</label>
            <input {...register("supportPhone")} placeholder="(11) 0000-0000" className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>E-mail de Suporte</label>
            <input {...register("supportEmail")} placeholder="suporte@empresa.com.br" className={inputClass} />
            {errors.supportEmail && <p className="mt-1 text-xs text-red-500 font-medium">{errors.supportEmail.message}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          {loading ? "Gravando..." : "Salvar Dados da Empresa"}
        </button>
      </div>
    </form>
  );
}
