"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";

const regulatorySchema = z.object({
  cvmLimit: z.number().min(0, "O limite não pode ser negativo"),
});

type RegulatoryValues = z.infer<typeof regulatorySchema>;

export function RegulatorySettingsForm({ initialConfig }: { initialConfig: { cvmLimit: number } }) {
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegulatoryValues>({
    resolver: zodResolver(regulatorySchema),
    defaultValues: { cvmLimit: initialConfig.cvmLimit },
  });

  const onSubmit = async (data: RegulatoryValues) => {
    setLoading(true);
    setSuccessMsg(false);
    const res = await updateSystemConfig({ cvmLimit: data.cvmLimit });
    setLoading(false);
    if (res && "error" in res && res.error) {
      alert(`Erro ao salvar: ${res.error}`);
      return;
    }
    setSuccessMsg(true);
    setTimeout(() => setSuccessMsg(false), 4000);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {successMsg && (
        <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-semibold">
          <CheckCircle size={16} />
          Parâmetro regulatório salvo com sucesso!
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm max-w-lg">
        <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
          <Shield size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Limite CVM 88 (Investidor de Varejo)</h3>
        </div>
        <p className="text-xs text-gray-500 mb-6 leading-relaxed">
          Limite anual de aporte por investidor não qualificado, exigido pela Instrução CVM 88. Este valor é aplicado automaticamente na validação de todos os aportes — investidores qualificados (marcados no cadastro) não são limitados por este teto.
        </p>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-2">Limite Anual de Varejo (R$)</label>
          <Controller
            name="cvmLimit"
            control={control}
            render={({ field }) => (
              <CurrencyInput
                value={field.value}
                onChange={field.onChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 font-medium focus:bg-white focus:outline-none focus:border-[#DF9A00] transition-all"
              />
            )}
          />
          {errors.cvmLimit && <p className="mt-1 text-xs text-red-500 font-medium">{errors.cvmLimit.message}</p>}
          <p className="mt-1.5 text-xs text-gray-500">Deixe <strong>R$ 0,00</strong> para não aplicar limite anual (padrão da Aptrade: sócios investidores sem teto).</p>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          {loading ? "Gravando..." : "Salvar Limite CVM"}
        </button>
      </div>
    </form>
  );
}
