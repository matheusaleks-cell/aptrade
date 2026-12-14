"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Building2, User, Search, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { lookupCnpj, lookupCep } from "@/lib/actions-lookup";
import { maskCnpj, maskCpf, maskPhone, unmaskDigits } from "@/lib/masks";

export interface NewPersonInput {
  personType: "PJ" | "PF";
  // PJ: nome do responsável pelo acesso; PF: nome completo
  name: string;
  email: string;
  phone: string;
  cpfCnpj: string;
  companyName: string;
  tradeName: string;
  stateRegistration: string;
  cep: string;
  street: string;
  addressNumber: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export const emptyNewPerson: NewPersonInput = {
  personType: "PJ",
  name: "",
  email: "",
  phone: "",
  cpfCnpj: "",
  companyName: "",
  tradeName: "",
  stateRegistration: "",
  cep: "",
  street: "",
  addressNumber: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

/** Mensagem do que falta para o cadastro novo ser válido, ou null se está completo. */
export function newPersonMissing(p: NewPersonInput, roleLabel: string): string | null {
  const digits = unmaskDigits(p.cpfCnpj);
  if (p.personType === "PJ") {
    if (digits.length !== 14) return `${roleLabel}: informe um CNPJ válido.`;
    if (!p.companyName.trim()) return `${roleLabel}: informe a razão social.`;
    if (!p.name.trim()) return `${roleLabel}: informe o nome do responsável.`;
  } else {
    if (!p.name.trim()) return `${roleLabel}: informe o nome completo.`;
    if (digits && digits.length !== 11) return `${roleLabel}: CPF incompleto.`;
  }
  if (!/^\S+@\S+\.\S+$/.test(p.email.trim())) return `${roleLabel}: informe um e-mail válido para o acesso.`;
  return null;
}

/** Converte o formulário no formato aceito pelo servidor (sem máscaras). */
export function toNewPersonPayload(p: NewPersonInput) {
  return {
    ...p,
    cpfCnpj: unmaskDigits(p.cpfCnpj),
    phone: unmaskDigits(p.phone),
    cep: unmaskDigits(p.cep),
    // PF não tem dados de empresa
    ...(p.personType === "PF" ? { companyName: "", tradeName: "", stateRegistration: "" } : {}),
  };
}

interface UserOption {
  id: string;
  name: string;
  role: string;
  email: string;
}

export function RecipientPicker({
  roleLabel,
  options,
  mode,
  setMode,
  selectedId,
  setSelectedId,
  newPerson,
  setNewPerson,
  inputClass,
  labelClass,
  disabled,
  hideModeToggle,
}: {
  roleLabel: string;
  options: UserOption[];
  mode: "existing" | "new";
  setMode: (m: "existing" | "new") => void;
  selectedId: string;
  setSelectedId: (id: string) => void;
  newPerson: NewPersonInput;
  setNewPerson: React.Dispatch<React.SetStateAction<NewPersonInput>>;
  inputClass: string;
  labelClass: string;
  disabled?: boolean;
  /** Esconde a troca "Já cadastrado / Cadastrar novo" (uso dentro do popup de cadastro) */
  hideModeToggle?: boolean;
}) {
  const [lookingUp, setLookingUp] = useState(false);
  const [situacao, setSituacao] = useState<string | null>(null);
  const isPJ = newPerson.personType === "PJ";
  const set = (patch: Partial<NewPersonInput>) => setNewPerson((prev) => ({ ...prev, ...patch }));

  async function handleCnpjLookup() {
    setLookingUp(true);
    const res = await lookupCnpj(newPerson.cpfCnpj);
    setLookingUp(false);
    if (res.error || !res.data) {
      toast.error(res.error || "CNPJ não encontrado.");
      return;
    }
    const d = res.data;
    setSituacao(d.situacaoCadastral || null);
    setNewPerson((prev) => ({
      ...prev,
      companyName: d.companyName || prev.companyName,
      tradeName: d.tradeName || prev.tradeName,
      cep: d.cep ? d.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2") : prev.cep,
      street: d.street || prev.street,
      addressNumber: d.addressNumber || prev.addressNumber,
      complement: d.complement || prev.complement,
      neighborhood: d.neighborhood || prev.neighborhood,
      city: d.city || prev.city,
      state: d.state || prev.state,
      phone: prev.phone || (d.phone ? maskPhone(d.phone) : ""),
      email: prev.email || d.email || "",
    }));
    toast.success("Dados da empresa preenchidos pela Receita Federal.");
  }

  async function handleCepLookup() {
    if (unmaskDigits(newPerson.cep).length !== 8) return;
    const res = await lookupCep(newPerson.cep);
    if (res.data) {
      set({
        street: res.data.street || newPerson.street,
        neighborhood: res.data.neighborhood || newPerson.neighborhood,
        city: res.data.city || newPerson.city,
        state: res.data.state || newPerson.state,
      });
    }
  }

  const situacaoAtiva = situacao ? /ativa/i.test(situacao) : null;

  return (
    <div className={`p-4 rounded-xl border border-gray-200 bg-gray-50/50 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <label className="text-sm font-semibold text-gray-800">{roleLabel}</label>
        {!hideModeToggle && <div className="flex rounded-lg border border-gray-200 overflow-hidden text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode("existing")}
            className={`px-3 py-1.5 transition-colors cursor-pointer ${mode === "existing" ? "bg-gray-800 text-white" : "bg-white text-gray-500 hover:bg-gray-100"}`}
          >
            Já cadastrado
          </button>
          <button
            type="button"
            onClick={() => setMode("new")}
            className={`px-3 py-1.5 transition-colors cursor-pointer ${mode === "new" ? "bg-gray-800 text-white" : "bg-white text-gray-500 hover:bg-gray-100"}`}
          >
            Cadastrar novo
          </button>
        </div>}
      </div>

      {mode === "existing" ? (
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className={inputClass}>
          <option value="">Nenhum</option>
          {options.map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
          ))}
        </select>
      ) : (
        <div className="space-y-4">
          {/* Tipo */}
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: "PJ", label: "Empresa (CNPJ)", Icon: Building2 },
              { v: "PF", label: "Pessoa física (CPF)", Icon: User },
            ] as const).map(({ v, label, Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => { set({ personType: v, cpfCnpj: "" }); setSituacao(null); }}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  newPerson.personType === v
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>

          {isPJ ? (
            <>
              {/* Empresa */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Dados da empresa</p>
                <div>
                  <label className={labelClass}>CNPJ *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="00.000.000/0000-00"
                      value={newPerson.cpfCnpj}
                      onChange={(e) => { set({ cpfCnpj: maskCnpj(e.target.value) }); setSituacao(null); }}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={handleCnpjLookup}
                      disabled={lookingUp || unmaskDigits(newPerson.cpfCnpj).length !== 14}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg bg-gray-800 text-white text-xs font-semibold hover:bg-gray-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {lookingUp ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                      Buscar
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Busca na Receita Federal e preenche razão social e endereço.</p>
                  {situacao && (
                    <p className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold ${situacaoAtiva ? "text-emerald-600" : "text-red-600"}`}>
                      {situacaoAtiva ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                      Situação cadastral: {situacao}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Razão social *</label>
                  <input type="text" value={newPerson.companyName} onChange={(e) => set({ companyName: e.target.value })} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Nome fantasia</label>
                    <input type="text" value={newPerson.tradeName} onChange={(e) => set({ tradeName: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Inscrição estadual</label>
                    <input type="text" value={newPerson.stateRegistration} onChange={(e) => set({ stateRegistration: e.target.value })} placeholder="Ou ISENTO" className={inputClass} />
                  </div>
                </div>
              </div>

              {/* Responsável */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Responsável pelo acesso</p>
                <div>
                  <label className={labelClass}>Nome do responsável *</label>
                  <input type="text" value={newPerson.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>E-mail de contato *</label>
                    <input type="email" value={newPerson.email} onChange={(e) => set({ email: e.target.value })} placeholder="contato@empresa.com.br" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Telefone / WhatsApp</label>
                    <input type="text" inputMode="tel" value={newPerson.phone} onChange={(e) => set({ phone: maskPhone(e.target.value) })} placeholder="(00) 00000-0000" className={inputClass} />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Dados pessoais</p>
              <div>
                <label className={labelClass}>Nome completo *</label>
                <input type="text" value={newPerson.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>CPF</label>
                  <input type="text" inputMode="numeric" value={newPerson.cpfCnpj} onChange={(e) => set({ cpfCnpj: maskCpf(e.target.value) })} placeholder="000.000.000-00" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Telefone / WhatsApp</label>
                  <input type="text" inputMode="tel" value={newPerson.phone} onChange={(e) => set({ phone: maskPhone(e.target.value) })} placeholder="(00) 00000-0000" className={inputClass} />
                </div>
              </div>
              <div>
                <label className={labelClass}>E-mail de contato *</label>
                <input type="email" value={newPerson.email} onChange={(e) => set({ email: e.target.value })} placeholder="contato@empresa.com.br" className={inputClass} />
              </div>
            </div>
          )}

          {/* Endereço */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Endereço</p>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelClass}>CEP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={newPerson.cep}
                  onChange={(e) => set({ cep: unmaskDigits(e.target.value).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2") })}
                  onBlur={handleCepLookup}
                  placeholder="00000-000"
                  className={inputClass}
                />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Logradouro</label>
                <input type="text" value={newPerson.street} onChange={(e) => set({ street: e.target.value })} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelClass}>Número</label>
                <input type="text" value={newPerson.addressNumber} onChange={(e) => set({ addressNumber: e.target.value })} className={inputClass} />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Complemento</label>
                <input type="text" value={newPerson.complement} onChange={(e) => set({ complement: e.target.value })} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-6 gap-2">
              <div className="col-span-2">
                <label className={labelClass}>Bairro</label>
                <input type="text" value={newPerson.neighborhood} onChange={(e) => set({ neighborhood: e.target.value })} className={inputClass} />
              </div>
              <div className="col-span-3">
                <label className={labelClass}>Cidade</label>
                <input type="text" value={newPerson.city} onChange={(e) => set({ city: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>UF</label>
                <input type="text" maxLength={2} value={newPerson.state} onChange={(e) => set({ state: e.target.value.toUpperCase() })} className={inputClass} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
