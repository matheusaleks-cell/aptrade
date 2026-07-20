"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateMyOwnerProfile } from "@/lib/actions-project-owner";
import { lookupCep, lookupCnpj } from "@/lib/actions-lookup";
import { PasswordForm } from "@/components/PasswordForm";
import { SessionsPanel } from "@/components/account/SessionsPanel";
import { NotificationPrefsPanel } from "@/components/account/NotificationPrefsPanel";
import { PushNotificationsPanel } from "@/components/account/PushNotificationsPanel";
import { PrivacyPanel } from "@/components/account/PrivacyPanel";
import { User, Building2, MapPin, Search, KeyRound, ShieldCheck, ShieldAlert, Bell, EyeOff } from "lucide-react";

interface Profile {
  name: string;
  email: string;
  cpfCnpj: string | null;
  phone: string | null;
  cep: string | null;
  street: string | null;
  addressNumber: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  companyName: string | null;
  tradeName: string | null;
  stateRegistration: string | null;
  approved: boolean;
}

export function PerfilClient({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lookingCep, setLookingCep] = useState(false);
  const [lookingCnpj, setLookingCnpj] = useState(false);

  const [phone, setPhone] = useState(profile.phone || "");
  const [cpfCnpj, setCpfCnpj] = useState(profile.cpfCnpj || "");
  const [companyName, setCompanyName] = useState(profile.companyName || "");
  const [tradeName, setTradeName] = useState(profile.tradeName || "");
  const [stateRegistration, setStateRegistration] = useState(profile.stateRegistration || "");
  const [cep, setCep] = useState(profile.cep || "");
  const [street, setStreet] = useState(profile.street || "");
  const [addressNumber, setAddressNumber] = useState(profile.addressNumber || "");
  const [complement, setComplement] = useState(profile.complement || "");
  const [neighborhood, setNeighborhood] = useState(profile.neighborhood || "");
  const [city, setCity] = useState(profile.city || "");
  const [state, setState] = useState(profile.state || "");

  async function handleLookupCep() {
    setLookingCep(true);
    const res = await lookupCep(cep);
    setLookingCep(false);
    if (res.error || !res.data) {
      toast.error(res.error || "CEP não encontrado.");
      return;
    }
    setStreet(res.data.street);
    setNeighborhood(res.data.neighborhood);
    setCity(res.data.city);
    setState(res.data.state);
  }

  async function handleLookupCnpj() {
    setLookingCnpj(true);
    const res = await lookupCnpj(cpfCnpj);
    setLookingCnpj(false);
    if (res.error || !res.data) {
      toast.error(res.error || "CNPJ não encontrado.");
      return;
    }
    setCompanyName(res.data.companyName);
    setTradeName(res.data.tradeName);
    setCep(res.data.cep);
    setStreet(res.data.street);
    setAddressNumber(res.data.addressNumber);
    setComplement(res.data.complement);
    setNeighborhood(res.data.neighborhood);
    setCity(res.data.city);
    setState(res.data.state);
    if (res.data.phone) setPhone(res.data.phone);
  }

  async function handleSave() {
    setSaving(true);
    const res = await updateMyOwnerProfile({
      phone: phone || null,
      cpfCnpj: cpfCnpj || null,
      cep: cep || null,
      street: street || null,
      addressNumber: addressNumber || null,
      complement: complement || null,
      neighborhood: neighborhood || null,
      city: city || null,
      state: state || null,
      companyName: companyName || null,
      tradeName: tradeName || null,
      stateRegistration: stateRegistration || null,
    });
    setSaving(false);
    if (res?.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Dados atualizados com sucesso!");
    setEditMode(false);
    router.refresh();
  }

  const inputClass =
    "w-full px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50";
  const labelClass = "text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block";

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Perfil</h1>
          <p className="text-sm text-slate-400 mt-1">Dados cadastrais da sua empresa</p>
        </div>
        <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border shrink-0"
          style={profile.approved
            ? { color: "#34d399", background: "rgba(16,185,129,0.1)", borderColor: "rgba(16,185,129,0.2)" }
            : { color: "#fbbf24", background: "rgba(245,196,0,0.1)", borderColor: "rgba(245,196,0,0.2)" }}
        >
          {profile.approved ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
          {profile.approved ? "Cadastro Aprovado" : "Cadastro em Análise"}
        </span>
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-300">
            <User size={16} />
            <span className="text-sm font-semibold">Dados Cadastrados</span>
          </div>
          {!editMode && (
            <button
              onClick={() => setEditMode(true)}
              className="text-xs font-bold text-[#F5C400] hover:text-white bg-[#F5C400]/10 hover:bg-[#F5C400] hover:text-black border border-[#F5C400]/20 px-3 py-1.5 rounded-lg transition-all"
            >
              Editar Dados
            </button>
          )}
        </div>

        {!editMode ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className={labelClass}>Empresa</p>
              <p className="text-sm text-slate-200">{profile.companyName || "—"}</p>
            </div>
            <div>
              <p className={labelClass}>Responsável</p>
              <p className="text-sm text-slate-200">{profile.name}</p>
            </div>
            <div>
              <p className={labelClass}>Email</p>
              <p className="text-sm text-slate-200">{profile.email}</p>
            </div>
            <div>
              <p className={labelClass}>CNPJ / CPF</p>
              <p className="text-sm text-slate-200">{profile.cpfCnpj || "—"}</p>
            </div>
            <div>
              <p className={labelClass}>Nome Fantasia</p>
              <p className="text-sm text-slate-200">{profile.tradeName || "—"}</p>
            </div>
            <div>
              <p className={labelClass}>Inscrição Estadual</p>
              <p className="text-sm text-slate-200">{profile.stateRegistration || "—"}</p>
            </div>
            <div className="sm:col-span-2">
              <p className={labelClass}>Endereço</p>
              <p className="text-sm text-slate-200">
                {profile.street
                  ? `${profile.street}, ${profile.addressNumber || "s/n"}${profile.complement ? ` - ${profile.complement}` : ""} — ${profile.neighborhood || ""}, ${profile.city || ""}/${profile.state || ""} — ${profile.cep || ""}`
                  : "Não informado"}
              </p>
            </div>
            <div>
              <p className={labelClass}>Telefone</p>
              <p className="text-sm text-slate-200">{profile.phone || "—"}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>CNPJ / CPF</label>
                <div className="flex gap-2">
                  <input value={cpfCnpj} onChange={(e) => setCpfCnpj(e.target.value)} className={inputClass} />
                  <button
                    type="button"
                    onClick={handleLookupCnpj}
                    disabled={lookingCnpj}
                    title="Buscar dados da empresa pelo CNPJ"
                    className="px-3 rounded-xl bg-[#F5C400]/10 border border-[#F5C400]/30 text-[#F5C400] hover:bg-[#F5C400]/20 transition-colors disabled:opacity-40 shrink-0"
                  >
                    {lookingCnpj ? "..." : <Search size={14} />}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelClass}>Telefone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="(00) 00000-0000" />
              </div>
            </div>

            <div className="space-y-3 p-3 bg-black/20 border border-white/5 rounded-xl">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <Building2 size={12} /> Dados da Empresa
              </div>
              <div>
                <label className={labelClass}>Razão Social</label>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Nome Fantasia</label>
                  <input value={tradeName} onChange={(e) => setTradeName(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Inscrição Estadual</label>
                  <input value={stateRegistration} onChange={(e) => setStateRegistration(e.target.value)} className={inputClass} placeholder="ISENTO se não houver" />
                </div>
              </div>
            </div>

            <div className="space-y-3 p-3 bg-black/20 border border-white/5 rounded-xl">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <MapPin size={12} /> Endereço
              </div>
              <div className="flex gap-2">
                <input value={cep} onChange={(e) => setCep(e.target.value)} placeholder="CEP" className="w-32 px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
                <button
                  type="button"
                  onClick={handleLookupCep}
                  disabled={lookingCep}
                  title="Buscar endereço pelo CEP"
                  className="px-3 rounded-xl bg-[#F5C400]/10 border border-[#F5C400]/30 text-[#F5C400] hover:bg-[#F5C400]/20 transition-colors disabled:opacity-40 shrink-0"
                >
                  {lookingCep ? "..." : <Search size={14} />}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Rua / Logradouro" className="col-span-2 px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
                <input value={addressNumber} onChange={(e) => setAddressNumber(e.target.value)} placeholder="Número" className="px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Complemento" className="px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
                <input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Bairro" className="px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Cidade" className="col-span-2 px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50" />
                <input value={state} onChange={(e) => setState(e.target.value.toUpperCase())} placeholder="UF" maxLength={2} className="px-3 py-2 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-[#F5C400]/50 uppercase" />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 text-sm font-bold bg-emerald-500/10 hover:bg-emerald-500 hover:text-black border border-emerald-500/20 text-emerald-400 py-2.5 rounded-xl transition-all disabled:opacity-40"
              >
                {saving ? "Salvando..." : "Salvar"}
              </button>
              <button
                onClick={() => setEditMode(false)}
                className="text-sm font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white py-2.5 px-4 rounded-xl transition-all"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] space-y-6">
        <div>
          <div className="flex items-center gap-2 mb-4 text-slate-300">
            <KeyRound size={16} />
            <span className="text-sm font-semibold">Segurança</span>
          </div>
          <PasswordForm />
        </div>
        <SessionsPanel />
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center gap-2 mb-4 text-slate-300">
          <Bell size={16} />
          <span className="text-sm font-semibold">Notificações</span>
        </div>
        <NotificationPrefsPanel
          showOpportunities={false}
          transactionsLabel="Andamento do Projeto"
          transactionsDesc="Avisos sobre o andamento logístico da carga e liberações financeiras."
          documentsLabel="Cadastro e Documentos"
          documentsDesc="Avisos sobre aprovação do cadastro e liberação de acesso."
        />
        <div className="mt-3">
          <PushNotificationsPanel />
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center gap-2 mb-4 text-slate-300">
          <EyeOff size={16} />
          <span className="text-sm font-semibold">Privacidade</span>
        </div>
        <PrivacyPanel />
      </div>
    </div>
  );
}
