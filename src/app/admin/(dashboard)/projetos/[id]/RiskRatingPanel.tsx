"use client";

import { useState } from "react";
import { updateProjectRiskRating } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { ShieldAlert } from "lucide-react";

const RISK_LEVELS = ["BAIXO", "MEDIO", "ALTO"] as const;
const OWNER_RATINGS = ["A", "B", "C", "D", "E"] as const;

export function RiskRatingPanel({
  projectId,
  initialRiskLevel,
  initialOwnerRating,
}: {
  projectId: string;
  initialRiskLevel: string;
  initialOwnerRating: string;
}) {
  const [riskLevel, setRiskLevel] = useState(initialRiskLevel);
  const [ownerRating, setOwnerRating] = useState(initialOwnerRating);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    const result = await updateProjectRiskRating({
      projectId,
      riskLevel: riskLevel as (typeof RISK_LEVELS)[number],
      ownerRating: ownerRating as (typeof OWNER_RATINGS)[number],
    });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Classificação atualizada." });
    }
    setSaving(false);
  }

  const dirty = riskLevel !== initialRiskLevel || ownerRating !== initialOwnerRating;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-4">
        <ShieldAlert size={18} className="text-gray-500" />
        <h3 className="text-sm font-semibold text-gray-700">Risco e Rating do Tomador</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nível de Risco</label>
          <select
            value={riskLevel}
            onChange={(e) => setRiskLevel(e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="BAIXO">Baixo</option>
            <option value="MEDIO">Médio</option>
            <option value="ALTO">Alto</option>
          </select>
          <p className="text-xs text-gray-400 mt-1">
            Exibido na oportunidade e usado para exigir o Termo de Ciência de Risco de investidores com perfil incompatível.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Rating do Tomador</label>
          <select
            value={ownerRating}
            onChange={(e) => setOwnerRating(e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {OWNER_RATINGS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">Avaliação manual do admin, exibida aos investidores na oportunidade.</p>
        </div>
      </div>

      {message && (
        <p className={`text-sm mt-3 ${message.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
          {message.text}
        </p>
      )}

      <button
        onClick={handleSave}
        disabled={!dirty || saving}
        className="mt-4 bg-emerald-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? "Salvando..." : "Salvar Classificação"}
      </button>
    </div>
  );
}
