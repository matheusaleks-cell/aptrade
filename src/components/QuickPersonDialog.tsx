"use client";

import { useState } from "react";
import { toast } from "sonner";
import { X, Loader2, UserPlus } from "lucide-react";
import {
  RecipientPicker,
  emptyNewPerson,
  newPersonMissing,
  toNewPersonPayload,
  type NewPersonInput,
} from "@/app/admin/(dashboard)/simulador/RecipientPicker";
import { quickCreatePerson } from "@/lib/actions-people";
import type { GeneratedCredential } from "@/components/CredentialsDialog";

/** Ficha de cadastro em popup (tomador ou investidor), sem sair da tela atual. */
export function QuickPersonDialog({
  role,
  onClose,
  onCreated,
}: {
  role: "INVESTOR" | "PROJECT_OWNER";
  onClose: () => void;
  onCreated: (person: { id: string; name: string; email: string }, credential: GeneratedCredential) => void;
}) {
  const [person, setPerson] = useState<NewPersonInput>({ ...emptyNewPerson, personType: role === "INVESTOR" ? "PF" : "PJ" });
  const [saving, setSaving] = useState(false);
  const label = role === "INVESTOR" ? "Investidor" : "Tomador";

  async function save() {
    const missing = newPersonMissing(person, label);
    if (missing) return toast.error(missing);
    setSaving(true);
    const res = await quickCreatePerson(role, toNewPersonPayload(person));
    setSaving(false);
    if ("error" in res && res.error) return toast.error(res.error);
    if (!("data" in res) || !res.data) return;
    const d = res.data;
    toast.success(`${label} cadastrado.`);
    onCreated({ id: d.id, name: d.name, email: d.email }, { role: label, name: d.name, username: d.username, tempPassword: d.tempPassword });
  }

  const inputClass =
    "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl my-8" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900">Ficha de cadastro — {label}</h2>
            <p className="text-xs text-gray-500 mt-0.5">Ao salvar, o sistema gera o usuário e uma senha provisória (troca obrigatória no 1º acesso).</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-700 cursor-pointer" aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="p-6">
          <RecipientPicker
            roleLabel={label}
            options={[]}
            mode="new"
            setMode={() => {}}
            selectedId=""
            setSelectedId={() => {}}
            newPerson={person}
            setNewPerson={setPerson}
            inputClass={inputClass}
            labelClass="block text-xs font-semibold text-gray-600 mb-1"
            hideModeToggle
          />
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer">Cancelar</button>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} Cadastrar {label.toLowerCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
