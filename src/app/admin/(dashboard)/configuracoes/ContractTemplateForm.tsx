"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileSignature, Save, RotateCcw, Loader2 } from "lucide-react";
import { saveContractTemplate } from "@/lib/actions-project-docs";
import { getActionError } from "@/lib/safe-action-client";

export function ContractTemplateForm({
  initialTemplate,
  defaultTemplate,
  isDefault,
  variables,
}: {
  initialTemplate: string;
  defaultTemplate: string;
  isDefault: boolean;
  variables: { key: string; label: string }[];
}) {
  const [text, setText] = useState(initialTemplate);
  const [saving, setSaving] = useState(false);
  const [usingDefault, setUsingDefault] = useState(isDefault);
  const ref = useRef<HTMLTextAreaElement>(null);

  function insertVariable(key: string) {
    const el = ref.current;
    const token = `{{${key}}}`;
    if (!el) {
      setText((t) => t + token);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + token + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function handleSave() {
    setSaving(true);
    const res = await saveContractTemplate({ template: text });
    setSaving(false);
    const err = getActionError(res);
    if (err) return toast.error(err);
    setUsingDefault(false);
    toast.success("Modelo de contrato salvo. Os próximos contratos gerados usarão este texto.");
  }

  function handleRestore() {
    if (!window.confirm("Substituir o texto atual pelo modelo padrão? (Só é salvo quando você clicar em Salvar.)")) return;
    setText(defaultTemplate);
  }

  const usedKeys = new Set(Array.from(text.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi), (m) => m[1].toLowerCase()));
  const unknown = [...usedKeys].filter((k) => !variables.some((v) => v.key === k));

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
          <FileSignature size={18} />
        </div>
        <div>
          <h2 className="text-sm font-bold text-gray-900">Modelo de contrato</h2>
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
            Texto usado no botão <strong>Gerar contrato</strong> da documentação de cada projeto aprovado. Clique numa variável
            para inseri-la onde está o cursor — na geração ela é trocada pelo dado real (ex.: razão social do tomador).
            A primeira linha vira o título; linhas que começam com &quot;CLÁUSULA&quot; viram subtítulos.
            {usingDefault && <span className="ml-1 font-semibold text-amber-700">Você está vendo o modelo padrão.</span>}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4">
        <textarea
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck
          className="w-full min-h-[560px] rounded-xl border border-gray-200 p-4 font-mono text-[13px] leading-relaxed text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-3 h-fit">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Variáveis</p>
          <ul className="space-y-1">
            {variables.map((v) => (
              <li key={v.key}>
                <button
                  type="button"
                  onClick={() => insertVariable(v.key)}
                  title={v.label}
                  className={`w-full text-left rounded-lg px-2 py-1.5 hover:bg-white cursor-pointer ${usedKeys.has(v.key) ? "text-emerald-700" : "text-gray-700"}`}
                >
                  <span className="block font-mono text-[11px]">{`{{${v.key}}}`}</span>
                  <span className="block text-[11px] text-gray-500">{v.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {unknown.length > 0 && (
        <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
          Variáveis desconhecidas (sairão como &quot;________&quot;): {unknown.map((k) => `{{${k}}}`).join(", ")}
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleRestore}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
        >
          <RotateCcw size={13} />
          Restaurar modelo padrão
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Salvar modelo
        </button>
      </div>
    </div>
  );
}
