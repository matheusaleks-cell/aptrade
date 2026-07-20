"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Percent, CheckCircle } from "lucide-react";
import { updateSystemConfig } from "@/lib/actions";
import { PercentInput } from "@/components/inputs/PercentInput";
import { CurrencyInput } from "@/components/inputs/CurrencyInput";

const configRulesSchema = z.object({
  ii: z.number().min(0, "O valor não pode ser negativo"),
  pis: z.number().min(0, "O valor não pode ser negativo"),
  cofins: z.number().min(0, "O valor não pode ser negativo"),
  icms: z.number().min(0, "O valor não pode ser negativo"),
  salesTax: z.number().min(0, "O valor não pode ser negativo"),
  opEx: z.number().min(0, "O valor não pode ser negativo"),
  siscomexFixed: z.number().min(0, "O valor não pode ser negativo"),
});

type ConfigRulesValues = z.infer<typeof configRulesSchema>;

interface ConfigRulesFormProps {
  initialConfig: {
    iiRate: number;
    pisRate: number;
    cofinsRate: number;
    icmsRate: number;
    salesTaxRate: number;
    opExRate: number;
    siscomexFixed: number;
  };
}

export function ConfigRulesForm({ initialConfig }: ConfigRulesFormProps) {
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ConfigRulesValues>({
    resolver: zodResolver(configRulesSchema),
    defaultValues: {
      ii: initialConfig.iiRate * 100,
      pis: initialConfig.pisRate * 100,
      cofins: initialConfig.cofinsRate * 100,
      icms: initialConfig.icmsRate * 100,
      salesTax: initialConfig.salesTaxRate * 100,
      opEx: initialConfig.opExRate * 100,
      siscomexFixed: initialConfig.siscomexFixed,
    },
  });

  const onSubmit = async (data: ConfigRulesValues) => {
    setLoading(true);
    setSuccessMsg(false);

    const res = await updateSystemConfig({
      iiRate: data.ii / 100,
      pisRate: data.pis / 100,
      cofinsRate: data.cofins / 100,
      icmsRate: data.icms / 100,
      salesTaxRate: data.salesTax / 100,
      opExRate: data.opEx / 100,
      siscomexFixed: data.siscomexFixed,
    });

    setLoading(false);

    if (res && "error" in res && res.error) {
      alert(`Erro ao salvar configurações: ${res.error}`);
      return;
    }

    setSuccessMsg(true);
    setTimeout(() => setSuccessMsg(false), 4000);
  };

  const fieldClass =
    "w-full pl-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 font-medium focus:bg-white focus:outline-none focus:border-[#DF9A00] transition-all";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {successMsg && (
        <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300">
          <CheckCircle size={16} />
          Alíquotas fiscais salvas com sucesso!
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-6 border-b border-gray-100 pb-3">
          <Percent size={18} className="text-[#DF9A00]" />
          <h3 className="text-sm font-semibold text-gray-800">Alíquotas de Importação Padrão</h3>
        </div>

        <p className="text-xs text-gray-500 mb-6 leading-relaxed">
          Valores usados como padrão para o cálculo de nacionalização em novos lotes, projetos e simulações. Alterar aqui não afeta lotes/simulações já criados.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {([
            { name: "ii" as const, label: "Imposto de Importação (II)" },
            { name: "pis" as const, label: "PIS Aduaneiro" },
            { name: "cofins" as const, label: "COFINS Aduaneiro" },
            { name: "icms" as const, label: "ICMS de Importação" },
            { name: "salesTax" as const, label: "Imposto sobre Vendas (Sales Tax)" },
            { name: "opEx" as const, label: "Taxa Operacional OpEx" },
          ]).map((f) => (
            <div key={f.name}>
              <label className="block text-xs font-semibold text-gray-600 mb-2">{f.label}</label>
              <Controller
                name={f.name}
                control={control}
                render={({ field }) => (
                  <PercentInput scale="whole" value={field.value} onChange={field.onChange} className={fieldClass} />
                )}
              />
              {errors[f.name] && <p className="mt-1 text-xs text-red-500 font-medium">{errors[f.name]?.message}</p>}
            </div>
          ))}

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-2">Taxa Fixa SISCOMEX (R$)</label>
            <Controller
              name="siscomexFixed"
              control={control}
              render={({ field }) => (
                <CurrencyInput value={field.value} onChange={field.onChange} className={fieldClass.replace("pl-4", "px-4")} />
              )}
            />
            {errors.siscomexFixed && <p className="mt-1 text-xs text-red-500 font-medium">{errors.siscomexFixed.message}</p>}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3 bg-[#DF9A00] hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          {loading ? "Gravando..." : "Salvar Alíquotas"}
        </button>
      </div>
    </form>
  );
}
