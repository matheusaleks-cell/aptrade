"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { upsertCategoryMapping, deleteCategoryMapping } from "@/lib/actions-market-trends";
import { getActionError } from "@/lib/safe-action-client";
import { toast } from "sonner";
import { Plus, Trash2, Edit, TrendingUp, CheckSquare, Square, ShieldCheck, Sparkles } from "lucide-react";

interface MappingItem {
  id: string;
  internalCategory: string;
  mlSiteId: string;
  mlCategoryId: string;
}

// Categorias oficiais populares do Mercado Livre pré-configuradas para marcar com 1 clique (ticar)
const PREDEFINED_ML_CATEGORIES = [
  { name: "Eletrônicos, Áudio e Vídeo", mlCategoryId: "MLB1000", icon: "🎧" },
  { name: "Ferramentas e Indústria", mlCategoryId: "MLB1430", icon: "🛠️" },
  { name: "Celulares e Telefones", mlCategoryId: "MLB1051", icon: "📱" },
  { name: "Informática e Acessórios", mlCategoryId: "MLB1648", icon: "💻" },
  { name: "Acessórios para Veículos", mlCategoryId: "MLB5672", icon: "🚗" },
  { name: "Casa, Móveis e Decoração", mlCategoryId: "MLB1574", icon: "🏠" },
  { name: "Esportes e Fitness", mlCategoryId: "MLB1276", icon: "⚽" },
  { name: "Beleza e Cuidado Pessoal", mlCategoryId: "MLB1246", icon: "💄" },
  { name: "Games e Consoles", mlCategoryId: "MLB1144", icon: "🎮" },
  { name: "Calçados, Roupas e Bolsas", mlCategoryId: "MLB1430", icon: "👔" },
  { name: "Brinquedos e Hobbies", mlCategoryId: "MLB1132", icon: "🧸" },
  { name: "Saúde e Equipamentos Médicos", mlCategoryId: "MLB409431", icon: "🩺" },
];

export function MarketTrendMappingForm({
  mappings,
  productCategories,
}: {
  mappings: MappingItem[];
  productCategories: string[];
}) {
  const router = useRouter();
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [editing, setEditing] = useState<MappingItem | null>(null);
  const [loadingCategory, setLoadingCategory] = useState<string | null>(null);

  // Mapeamentos ativos no banco
  const activeCategorySet = new Set(mappings.map((m) => m.mlCategoryId));

  // Ticar / Desmarcar categoria pré-definida
  async function handleToggleCategory(name: string, mlCategoryId: string) {
    const existingMapping = mappings.find((m) => m.mlCategoryId === mlCategoryId || m.internalCategory === name);
    setLoadingCategory(mlCategoryId);

    if (existingMapping) {
      // Se já estava ativado, desmarca (deleta)
      const res = await deleteCategoryMapping({ id: existingMapping.id });
      setLoadingCategory(null);
      const error = getActionError(res);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(`Categoria "${name}" desativada do Radar.`);
    } else {
      // Se estava desmarcado, ativa (cria)
      const res = await upsertCategoryMapping({
        internalCategory: name,
        mlSiteId: "MLB",
        mlCategoryId: mlCategoryId,
      });
      setLoadingCategory(null);
      const error = getActionError(res);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(`Categoria "${name}" ativada no Radar!`);
    }

    router.refresh();
  }

  async function handleCustomSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoadingCategory("custom");
    const fd = new FormData(e.currentTarget);
    const res = await upsertCategoryMapping({
      id: editing?.id,
      internalCategory: fd.get("internalCategory") as string,
      mlSiteId: (fd.get("mlSiteId") as string) || "MLB",
      mlCategoryId: fd.get("mlCategoryId") as string,
    });
    setLoadingCategory(null);
    const error = getActionError(res);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(editing ? "Mapeamento atualizado!" : "Mapeamento personalizado criado!");
    setShowCustomForm(false);
    setEditing(null);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Remover este mapeamento? O histórico de tendências já coletado não é apagado.")) return;
    const res = await deleteCategoryMapping({ id });
    const error = getActionError(res);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Mapeamento removido.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-3 border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-[#DF9A00]" />
            <h3 className="text-base font-extrabold text-gray-900">Radar de Mercado — Seleção de Categorias por Checkbox</h3>
          </div>
          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 flex items-center gap-1">
            <Sparkles size={12} className="text-[#DF9A00]" /> {mappings.length} Ativas
          </span>
        </div>

        <p className="text-xs text-gray-500 mb-6 leading-relaxed">
          Marque (tique) os checkboxes abaixo para escolher quais categorias do Mercado Livre serão monitoradas pelo Radar de Mercado. O robô atualizará as tendências e produtos mais vendidos diariamente.
        </p>

        {/* Grid de Categorias com Checkbox (Ticar com 1 Clique) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {PREDEFINED_ML_CATEGORIES.map((cat) => {
            const isChecked = activeCategorySet.has(cat.mlCategoryId) || mappings.some((m) => m.internalCategory === cat.name);
            const isLoading = loadingCategory === cat.mlCategoryId;

            return (
              <div
                key={cat.mlCategoryId}
                onClick={() => !isLoading && handleToggleCategory(cat.name, cat.mlCategoryId)}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer select-none ${
                  isChecked
                    ? "bg-amber-50/70 border-[#DF9A00]/50 shadow-sm"
                    : "bg-gray-50/50 border-gray-200 hover:bg-gray-100/70"
                } ${isLoading ? "opacity-50 pointer-events-none" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <div className="text-[#DF9A00]">
                    {isChecked ? <CheckSquare size={18} className="fill-amber-500 text-white" /> : <Square size={18} className="text-gray-400" />}
                  </div>
                  <div>
                    <p className={`text-xs font-bold ${isChecked ? "text-amber-950" : "text-gray-700"}`}>
                      {cat.icon} {cat.name}
                    </p>
                    <p className="text-[10px] text-gray-400 font-mono mt-0.5">ID ML: {cat.mlCategoryId}</p>
                  </div>
                </div>

                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isChecked ? "bg-amber-200/60 text-amber-900" : "bg-gray-200/60 text-gray-500"
                }`}>
                  {isChecked ? "ATIVADO" : "INATIVO"}
                </span>
              </div>
            );
          })}
        </div>

        {/* Outra Categoria Customizada */}
        <div className="pt-4 border-t border-gray-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-gray-700">Precisa monitorar uma categoria específica ou código NCM diferente?</p>
            <button
              onClick={() => {
                setEditing(null);
                setShowCustomForm(!showCustomForm);
              }}
              className="flex items-center gap-1.5 text-xs font-bold text-[#DF9A00] hover:underline"
            >
              <Plus size={14} /> {showCustomForm ? "Ocultar Formulário Customizado" : "Adicionar Código Customizado"}
            </button>
          </div>

          {showCustomForm && (
            <form onSubmit={handleCustomSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200 animate-fade-in">
              <div>
                <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Categoria Interna *</label>
                <input
                  name="internalCategory"
                  list="internal-categories"
                  required
                  defaultValue={editing?.internalCategory}
                  disabled={!!editing}
                  placeholder="Ex: Sensores Industriais"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                />
                <datalist id="internal-categories">
                  {productCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Site ML</label>
                <input
                  name="mlSiteId"
                  defaultValue={editing?.mlSiteId ?? "MLB"}
                  placeholder="MLB"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">ID da Categoria ML *</label>
                <input
                  name="mlCategoryId"
                  required
                  defaultValue={editing?.mlCategoryId}
                  placeholder="Ex: MLB9031"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={loadingCategory === "custom"}
                  className="flex-1 bg-[#DF9A00] text-white px-4 py-2 rounded-lg text-xs font-bold hover:brightness-95 disabled:opacity-50"
                >
                  {loadingCategory === "custom" ? "Salvando..." : "Salvar Categoria"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Tabela de Resumo dos Mapeamentos Salvos */}
        {mappings.length > 0 && (
          <div className="mt-6 pt-4 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-700 mb-3">Mapeamentos Ativos no Banco de Dados:</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 bg-gray-50/50">
                    <th className="text-left py-2 px-3">Categoria APTRADE</th>
                    <th className="text-left py-2 px-3">Site ML</th>
                    <th className="text-left py-2 px-3">ID Categoria ML</th>
                    <th className="text-center py-2 px-3">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {mappings.map((m) => (
                    <tr key={m.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-2.5 px-3 font-bold text-gray-800">{m.internalCategory}</td>
                      <td className="py-2.5 px-3 text-gray-600">{m.mlSiteId}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-amber-700">{m.mlCategoryId}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button onClick={() => handleDelete(m.id)} className="p-1 hover:bg-red-50 rounded text-red-500" title="Excluir">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

