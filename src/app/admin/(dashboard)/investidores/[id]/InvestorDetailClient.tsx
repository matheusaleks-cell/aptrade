"use client";

import { useState } from "react";
import Link from "next/link";
import {
  updateInvestor,
  resetInvestorPassword,
  uploadInvestorDocument,
  deleteInvestorDocument,
  getDocumentContent,
} from "@/lib/actions-investors";
import { lookupCep, lookupCnpj } from "@/lib/actions-lookup";
import { getActionError } from "@/lib/safe-action-client";
import { formatBRL } from "@/lib/calculations";
import { StatusBadge } from "@/components/StatusBadge";
import { DocumentUpload } from "@/components/DocumentUpload";
import { BRAZILIAN_BANKS } from "@/lib/banks";
import { CargoPipeline } from "@/components/CargoPipeline";
import {
  User,
  Building2,
  FolderOpen,
  FileText,
  KeyRound,
  Save,
  CheckCircle,
  AlertCircle,
  Search,
  MapPin,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface InvestorData {
  id: string;
  name: string;
  email: string;
  personType?: string | null;
  cpfCnpj: string | null;
  phone: string | null;
  rg: string | null;
  address: string | null;
  cep?: string | null;
  street?: string | null;
  addressNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  companyName?: string | null;
  tradeName?: string | null;
  stateRegistration?: string | null;
  profession: string | null;
  bankName: string | null;
  bankAgency: string | null;
  bankAccount: string | null;
  pixKey: string | null;
  bankReferences: string | null;
  commercialRefs: string | null;
  approved: boolean;
  investments: any[];
  documents: any[];
  stats: {
    totalInvested: number;
    totalReceived: number;
    roi: number;
    activeProjects: number;
  };
}

export function InvestorDetailClient({
  investor,
  docCategories = ["Contrato", "Comprovante", "Legal", "Fiscal", "Outros"],
}: {
  investor: InvestorData;
  docCategories?: string[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"personal" | "bank" | "projects" | "documents">("personal");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [expandedInvIds, setExpandedInvIds] = useState<Set<string>>(new Set());

  function toggleInv(id: string) {
    setExpandedInvIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const [personalData, setPersonalData] = useState({
    name: investor.name || "",
    email: investor.email || "",
    phone: investor.phone || "",
    cpfCnpj: investor.cpfCnpj || "",
    rg: investor.rg || "",
    profession: investor.profession || "",
    address: investor.address || "",
  });

  const [personType, setPersonType] = useState(investor.personType || "PF");
  const [companyName, setCompanyName] = useState(investor.companyName || "");
  const [tradeName, setTradeName] = useState(investor.tradeName || "");
  const [stateRegistration, setStateRegistration] = useState(investor.stateRegistration || "");
  const [cep, setCep] = useState(investor.cep || "");
  const [street, setStreet] = useState(investor.street || "");
  const [addressNumber, setAddressNumber] = useState(investor.addressNumber || "");
  const [complement, setComplement] = useState(investor.complement || "");
  const [neighborhood, setNeighborhood] = useState(investor.neighborhood || "");
  const [city, setCity] = useState(investor.city || "");
  const [state, setState] = useState(investor.state || "");
  const [lookingCep, setLookingCep] = useState(false);
  const [lookingCnpj, setLookingCnpj] = useState(false);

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
    const res = await lookupCnpj(personalData.cpfCnpj);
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
  }

  const [bankData, setBankData] = useState({
    bankName: investor.bankName || "",
    bankAgency: investor.bankAgency || "",
    bankAccount: investor.bankAccount || "",
    pixKey: investor.pixKey || "",
  });

  async function handleSavePersonal() {
    setSaving(true);
    setMessage(null);
    const result = await updateInvestor({
      id: investor.id,
      name: personalData.name || undefined,
      email: personalData.email || undefined,
      phone: personalData.phone || null,
      cpfCnpj: personalData.cpfCnpj || null,
      rg: personalData.rg || null,
      profession: personalData.profession || null,
      address: personalData.address || null,
      personType,
      cep: cep || null,
      street: street || null,
      addressNumber: addressNumber || null,
      complement: complement || null,
      neighborhood: neighborhood || null,
      city: city || null,
      state: state || null,
      companyName: personType === "PJ" ? companyName || null : null,
      tradeName: personType === "PJ" ? tradeName || null : null,
      stateRegistration: personType === "PJ" ? stateRegistration || null : null,
    });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Dados pessoais atualizados." });
      router.refresh();
    }
    setSaving(false);
  }

  async function handleSaveBank() {
    setSaving(true);
    setMessage(null);
    const result = await updateInvestor({
      id: investor.id,
      bankName: bankData.bankName || null,
      bankAgency: bankData.bankAgency || null,
      bankAccount: bankData.bankAccount || null,
      pixKey: bankData.pixKey || null,
    });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Dados bancarios atualizados." });
      router.refresh();
    }
    setSaving(false);
  }

  async function handleResetPassword() {
    if (!newPassword) return;
    setResetLoading(true);
    setMessage(null);
    const result = await resetInvestorPassword({ userId: investor.id, newPassword });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Senha redefinida com sucesso." });
      setNewPassword("");
    }
    setResetLoading(false);
  }

  async function handleUploadDocument(data: {
    name: string;
    type: string;
    category: string;
    size: string;
    base64Data: string;
  }) {
    const result = await uploadInvestorDocument({ userId: investor.id, ...data });
    const error = getActionError(result);
    return error ? { error } : {};
  }

  async function handleDeleteDocument(id: string) {
    const result = await deleteInvestorDocument({ documentId: id });
    const error = getActionError(result);
    return error ? { error } : {};
  }

  async function handleDownloadDocument(id: string) {
    const result = await getDocumentContent({ documentId: id });
    const error = getActionError(result);
    if (error) return { error };
    return {
      base64Data: result?.data?.data?.base64Data,
      downloadUrl: result?.data?.data?.downloadUrl,
      name: result?.data?.data?.name,
    };
  }

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";

  const tabs = [
    { key: "personal" as const, label: "Dados Pessoais", icon: User },
    { key: "bank" as const, label: "Dados Bancarios", icon: Building2 },
    { key: "projects" as const, label: "Projetos", icon: FolderOpen },
    { key: "documents" as const, label: "Documentos", icon: FileText },
  ];

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {message.text}
        </div>
      )}

      <div className="flex gap-2 border-b border-gray-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? "border-emerald-600 text-emerald-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "personal" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Nome</label>
              <input
                type="text"
                value={personalData.name}
                onChange={(e) => setPersonalData({ ...personalData, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={personalData.email}
                onChange={(e) => setPersonalData({ ...personalData, email: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Telefone</label>
              <input
                type="text"
                value={personalData.phone}
                onChange={(e) => setPersonalData({ ...personalData, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tipo de Pessoa</label>
              <select value={personType} onChange={(e) => setPersonType(e.target.value)} className={inputClass}>
                <option value="PF">Pessoa Física</option>
                <option value="PJ">Pessoa Jurídica</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{personType === "PJ" ? "CNPJ" : "CPF"}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={personalData.cpfCnpj}
                  onChange={(e) => setPersonalData({ ...personalData, cpfCnpj: e.target.value })}
                  className={inputClass}
                />
                {personType === "PJ" && (
                  <button
                    type="button"
                    onClick={handleLookupCnpj}
                    disabled={lookingCnpj}
                    title="Buscar dados da empresa pelo CNPJ"
                    className="px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 transition-colors disabled:opacity-40 shrink-0"
                  >
                    {lookingCnpj ? "..." : <Search size={14} />}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelClass}>RG</label>
              <input
                type="text"
                value={personalData.rg}
                onChange={(e) => setPersonalData({ ...personalData, rg: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Profissao</label>
              <input
                type="text"
                value={personalData.profession}
                onChange={(e) => setPersonalData({ ...personalData, profession: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {personType === "PJ" && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                <Building2 size={13} /> Dados da Empresa
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Razão Social</label>
                  <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Nome Fantasia</label>
                  <input type="text" value={tradeName} onChange={(e) => setTradeName(e.target.value)} className={inputClass} />
                </div>
                <div className="md:col-span-3">
                  <label className={labelClass}>Inscrição Estadual</label>
                  <input type="text" value={stateRegistration} onChange={(e) => setStateRegistration(e.target.value)} className={inputClass} placeholder="ISENTO se não houver" />
                </div>
              </div>
            </div>
          )}

          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
              <MapPin size={13} /> Endereço
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>CEP</label>
                <div className="flex gap-2">
                  <input type="text" value={cep} onChange={(e) => setCep(e.target.value)} className={inputClass} />
                  <button
                    type="button"
                    onClick={handleLookupCep}
                    disabled={lookingCep}
                    title="Buscar endereço pelo CEP"
                    className="px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 transition-colors disabled:opacity-40 shrink-0"
                  >
                    {lookingCep ? "..." : <Search size={14} />}
                  </button>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Rua / Logradouro</label>
                <input type="text" value={street} onChange={(e) => setStreet(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Número</label>
                <input type="text" value={addressNumber} onChange={(e) => setAddressNumber(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Complemento</label>
                <input type="text" value={complement} onChange={(e) => setComplement(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Bairro</label>
                <input type="text" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Cidade</label>
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>UF</label>
                <input type="text" maxLength={2} value={state} onChange={(e) => setState(e.target.value.toUpperCase())} className={`${inputClass} uppercase`} />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSavePersonal}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              <Save size={14} />
              {saving ? "Salvando..." : "Salvar Dados Pessoais"}
            </button>
          </div>
        </div>
      )}

      {activeTab === "bank" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Banco</label>
              <select
                value={bankData.bankName}
                onChange={(e) => setBankData({ ...bankData, bankName: e.target.value })}
                className={inputClass}
              >
                <option value="">Selecione um banco</option>
                {BRAZILIAN_BANKS.map((b) => (
                  <option key={b.code} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Agencia</label>
              <input
                type="text"
                value={bankData.bankAgency}
                onChange={(e) => setBankData({ ...bankData, bankAgency: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Conta</label>
              <input
                type="text"
                value={bankData.bankAccount}
                onChange={(e) => setBankData({ ...bankData, bankAccount: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Chave PIX</label>
              <input
                type="text"
                value={bankData.pixKey}
                onChange={(e) => setBankData({ ...bankData, pixKey: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleSaveBank}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              <Save size={14} />
              {saving ? "Salvando..." : "Salvar Dados Bancarios"}
            </button>
          </div>

          <div className="border-t border-gray-100 pt-4 mt-4">
            <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2 mb-3">
              <KeyRound size={14} />
              Redefinir Senha
            </h4>
            <div className="flex items-end gap-3">
              <div className="flex-1 max-w-xs">
                <label className={labelClass}>Nova Senha</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                  placeholder="Minimo 6 caracteres"
                  minLength={6}
                />
              </div>
              <button
                onClick={handleResetPassword}
                disabled={resetLoading || newPassword.length < 6}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 transition-colors disabled:opacity-50"
              >
                {resetLoading ? "Redefinindo..." : "Redefinir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "projects" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">
            Projetos e Operações Vinculadas
          </h3>
          {investor.investments.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">
              Nenhum investimento encontrado.
            </p>
          ) : (
            <div className="space-y-4">
              {investor.investments.map((inv: any) => {
                const isExpanded = expandedInvIds.has(inv.id);
                return (
                  <div
                    key={inv.id}
                    className="border border-gray-200 rounded-xl p-4 space-y-3 transition-all"
                  >
                    {/* Cabeçalho do Card */}
                    <div className="flex items-center justify-between border-b border-gray-150 pb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-gray-800 truncate text-sm">
                            {inv.operation?.project?.name || "—"}
                          </h4>
                          <span className="text-xs font-mono text-gray-450 bg-gray-100 px-1.5 py-0.5 rounded">
                            {inv.operation?.operationCode || "—"}
                          </span>
                        </div>
                        <p className="text-xs text-gray-455 mt-0.5">
                          NCM: {inv.operation?.project?.productCategory || "—"}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 text-xs">
                        <div className="text-right">
                          <span className="block text-[10px] text-gray-400 uppercase tracking-widest font-semibold">Aporte</span>
                          <span className="font-bold text-gray-800">{formatBRL(inv.amount)}</span>
                        </div>
                        {inv.netReturn != null && (
                          <div className="text-right">
                            <span className="block text-[10px] text-gray-400 uppercase tracking-widest font-semibold">Retorno Líq.</span>
                            <span className="font-bold text-emerald-600">{formatBRL(inv.netReturn)}</span>
                          </div>
                        )}
                        <StatusBadge status={inv.status} />
                        <button
                          type="button"
                          onClick={() => toggleInv(inv.id)}
                          className="p-1 hover:bg-gray-100 rounded-lg text-gray-450"
                        >
                          {isExpanded ? <ChevronDown size={16} className="rotate-180 transition-transform" /> : <ChevronDown size={16} className="transition-transform" />}
                        </button>
                      </div>
                    </div>

                    {/* Detalhes Colapsáveis */}
                    {isExpanded && (
                      <div className="pt-2 space-y-4 text-xs animate-fade-in">
                        {/* Acompanhamento Logístico */}
                        <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-3">
                          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                            Timeline Logística (Track & Trace)
                          </p>
                          {inv.operation?.importLots && inv.operation.importLots.length > 0 ? (
                            <CargoPipeline lots={inv.operation.importLots} />
                          ) : (
                            <p className="text-gray-400 italic">Nenhum lote logístico associado a esta operação.</p>
                          )}
                        </div>

                        {/* Ciclos de Venda */}
                        <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-3">
                          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                            Ciclos de Vendas e Pagamentos
                          </p>
                          {inv.operation?.cycles && inv.operation.cycles.length > 0 ? (
                            <div className="space-y-3">
                              {inv.operation.cycles.map((cycle: any) => (
                                <div key={cycle.id} className="bg-white p-3 rounded-lg border border-gray-150">
                                  <div className="flex items-center justify-between border-b border-gray-100 pb-1.5 mb-2 font-bold text-gray-700">
                                    <span>Ciclo {cycle.cycleNumber}</span>
                                    <span className={cycle.status === "COMPLETED" ? "text-emerald-600" : "text-amber-600"}>
                                      {cycle.status === "COMPLETED" ? "Finalizado" : "Ativo"}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                    <div>
                                      <span className="text-[9px] text-gray-400 uppercase font-semibold">Faturamento Bruto</span>
                                      <span className="block font-bold text-gray-800">{formatBRL(cycle.grossRevenue)}</span>
                                    </div>
                                    <div>
                                      <span className="text-[9px] text-gray-400 uppercase font-semibold">Fatia do Investidor</span>
                                      <span className="block font-bold text-emerald-600">{formatBRL(cycle.investorShare)}</span>
                                    </div>
                                    <div>
                                      <span className="text-[9px] text-gray-400 uppercase font-semibold">Fatia do Tomador</span>
                                      <span className="block font-bold text-gray-850">{formatBRL(cycle.companyShare)}</span>
                                    </div>
                                    <div>
                                      <span className="text-[9px] text-gray-400 uppercase font-semibold">Carryover</span>
                                      <span className="block font-bold text-gray-800">{formatBRL(cycle.carryover)}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-gray-400 italic">Nenhum ciclo registrado para esta operação.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "documents" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <DocumentUpload
            documents={investor.documents}
            onUpload={handleUploadDocument}
            onDelete={handleDeleteDocument}
            onDownload={handleDownloadDocument}
            categories={docCategories}
          />
        </div>
      )}
    </div>
  );
}
