"use client";

import { useState } from "react";
import Link from "next/link";
import {
  updateProjectOwner,
  resetProjectOwnerPassword,
  uploadProjectOwnerDocumentAdmin,
  deleteProjectOwnerDocumentAdmin,
  getProjectOwnerDocumentContentAdmin,
} from "@/lib/actions-project-owner";
import { getActionError } from "@/lib/safe-action-client";
import { lookupCep, lookupCnpj } from "@/lib/actions-lookup";
import { formatBRL } from "@/lib/calculations";
import { StatusBadge } from "@/components/StatusBadge";
import { DocumentUpload } from "@/components/DocumentUpload";
import { CargoPipeline } from "@/components/CargoPipeline";
import { BRAZILIAN_BANKS } from "@/lib/banks";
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

interface Project {
  id: string;
  name: string;
  productCategory: string;
  status: string;
  operations: {
    id: string;
    operationCode: string;
    totalAmount: number;
    fundedAmount: number;
    status: string;
  }[];
}

interface TomadorData {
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
  projects: Project[];
  documents: {
    id: string;
    name: string;
    type: string;
    category: string;
    size: string | null;
    createdAt: Date | string;
  }[];
}

export function TomadorDetailClient({
  owner,
  docCategories = ["Contrato Social", "Comprovante de Endereço", "Societário", "Outros"],
}: {
  owner: TomadorData;
  docCategories?: string[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"personal" | "bank" | "projects" | "documents">("personal");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [expandedOps, setExpandedOps] = useState<Set<string>>(new Set());

  function toggleOp(id: string) {
    setExpandedOps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const [personalData, setPersonalData] = useState({
    name: owner.name || "",
    email: owner.email || "",
    phone: owner.phone || "",
    cpfCnpj: owner.cpfCnpj || "",
    rg: owner.rg || "",
    profession: owner.profession || "",
    address: owner.address || "",
  });

  const [personType, setPersonType] = useState(owner.personType || "PJ");
  const [companyName, setCompanyName] = useState(owner.companyName || "");
  const [tradeName, setTradeName] = useState(owner.tradeName || "");
  const [stateRegistration, setStateRegistration] = useState(owner.stateRegistration || "");
  const [cep, setCep] = useState(owner.cep || "");
  const [street, setStreet] = useState(owner.street || "");
  const [addressNumber, setAddressNumber] = useState(owner.addressNumber || "");
  const [complement, setComplement] = useState(owner.complement || "");
  const [neighborhood, setNeighborhood] = useState(owner.neighborhood || "");
  const [city, setCity] = useState(owner.city || "");
  const [state, setState] = useState(owner.state || "");
  const [lookingCep, setLookingCep] = useState(false);
  const [lookingCnpj, setLookingCnpj] = useState(false);
  const [approved, setApproved] = useState(owner.approved);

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
    setComplement(res.data.complement || "");
    setNeighborhood(res.data.neighborhood);
    setCity(res.data.city);
    setState(res.data.state);
  }

  const [bankData, setBankData] = useState({
    bankName: owner.bankName || "",
    bankAgency: owner.bankAgency || "",
    bankAccount: owner.bankAccount || "",
    pixKey: owner.pixKey || "",
  });

  async function handleSavePersonal() {
    setSaving(true);
    setMessage(null);
    const result = await updateProjectOwner({
      id: owner.id,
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
      approved,
    });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Dados pessoais e corporativos salvos." });
      router.refresh();
    }
    setSaving(false);
  }

  async function handleSaveBank() {
    setSaving(true);
    setMessage(null);
    const result = await updateProjectOwner({
      id: owner.id,
      bankName: bankData.bankName || null,
      bankAgency: bankData.bankAgency || null,
      bankAccount: bankData.bankAccount || null,
      pixKey: bankData.pixKey || null,
    });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Dados bancários salvos." });
      router.refresh();
    }
    setSaving(false);
  }

  async function handleResetPassword() {
    if (!newPassword) return;
    setResetLoading(true);
    setMessage(null);
    const result = await resetProjectOwnerPassword({ userId: owner.id, newPassword });
    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
    } else {
      setMessage({ type: "success", text: "Senha do tomador redefinida." });
      setNewPassword("");
    }
    setResetLoading(false);
  }

  async function handleUpload(data: {
    name: string;
    type: string;
    category: string;
    size: string;
    base64Data: string;
  }) {
    const result = await uploadProjectOwnerDocumentAdmin({ ...data, userId: owner.id });
    router.refresh();
    const error = getActionError(result);
    return error ? { error } : {};
  }

  async function handleDeleteDoc(id: string) {
    const result = await deleteProjectOwnerDocumentAdmin({ documentId: id });
    router.refresh();
    const error = getActionError(result);
    return error ? { error } : {};
  }

  async function handleDownloadDoc(id: string) {
    const result = await getProjectOwnerDocumentContentAdmin({ documentId: id });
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Sidebar de Abas */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 h-fit space-y-1">
        <button
          onClick={() => {
            setActiveTab("personal");
            setMessage(null);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "personal"
              ? "bg-emerald-50 text-emerald-700"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          }`}
        >
          <User size={16} />
          Dados Gerais
        </button>
        <button
          onClick={() => {
            setActiveTab("bank");
            setMessage(null);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "bank"
              ? "bg-emerald-50 text-emerald-700"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          }`}
        >
          <Building2 size={16} />
          Dados Bancários
        </button>
        <button
          onClick={() => {
            setActiveTab("projects");
            setMessage(null);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "projects"
              ? "bg-emerald-50 text-emerald-700"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          }`}
        >
          <FolderOpen size={16} />
          Projetos & Operações
        </button>
        <button
          onClick={() => {
            setActiveTab("documents");
            setMessage(null);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "documents"
              ? "bg-emerald-50 text-emerald-700"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          }`}
        >
          <FileText size={16} />
          Documentos da Empresa
        </button>
      </div>

      {/* Conteúdo Central */}
      <div className="lg:col-span-3 space-y-6">
        {message && (
          <div
            className={`flex items-center gap-2 p-4 rounded-lg text-sm ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            {message.text}
          </div>
        )}

        {/* ABA: DADOS GERAIS */}
        {activeTab === "personal" && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                Dados Gerais do Responsável
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Nome Completo *</label>
                  <input
                    value={personalData.name}
                    onChange={(e) =>
                      setPersonalData({ ...personalData, name: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email *</label>
                  <input
                    value={personalData.email}
                    onChange={(e) =>
                      setPersonalData({ ...personalData, email: e.target.value })
                    }
                    type="email"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Telefone</label>
                  <input
                    value={personalData.phone}
                    onChange={(e) =>
                      setPersonalData({ ...personalData, phone: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>RG</label>
                  <input
                    value={personalData.rg}
                    onChange={(e) =>
                      setPersonalData({ ...personalData, rg: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">
                Dados Corporativos (PJ/PF)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Tipo de Pessoa</label>
                  <select
                    value={personType}
                    onChange={(e) => setPersonType(e.target.value)}
                    className={inputClass}
                  >
                    <option value="PJ">Pessoa Jurídica</option>
                    <option value="PF">Pessoa Física</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>
                    {personType === "PJ" ? "CNPJ" : "CPF"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={personalData.cpfCnpj}
                      onChange={(e) =>
                        setPersonalData({ ...personalData, cpfCnpj: e.target.value })
                      }
                      className={inputClass}
                    />
                    {personType === "PJ" && (
                      <button
                        type="button"
                        onClick={handleLookupCnpj}
                        disabled={lookingCnpj}
                        className="px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        {lookingCnpj ? "..." : <Search size={14} />}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {personType === "PJ" && (
                <div className="p-4 bg-gray-50 border border-gray-100 rounded-lg space-y-3 mt-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Empresa Registrada
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className={labelClass}>Razão Social</label>
                      <input
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Nome Fantasia</label>
                      <input
                        value={tradeName}
                        onChange={(e) => setTradeName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Inscrição Estadual</label>
                      <input
                        value={stateRegistration}
                        onChange={(e) => setStateRegistration(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Endereço */}
              <div className="p-4 bg-gray-50 border border-gray-100 rounded-lg space-y-3 mt-3">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                  <MapPin size={12} /> Endereço Completo
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>CEP</label>
                    <div className="flex gap-2">
                      <input
                        value={cep}
                        onChange={(e) => setCep(e.target.value)}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={handleLookupCep}
                        disabled={lookingCep}
                        className="px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        {lookingCep ? "..." : <Search size={14} />}
                      </button>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Rua / Logradouro</label>
                    <input
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Número</label>
                    <input
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Complemento</label>
                    <input
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Bairro</label>
                    <input
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Cidade</label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>UF</label>
                    <input
                      value={state}
                      onChange={(e) => setState(e.target.value.toUpperCase())}
                      maxLength={2}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Acesso & Aprovação */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">
                Status de Cadastro
              </h3>
              <div className="flex items-center gap-2">
                <input
                  id="approved"
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                />
                <label htmlFor="approved" className="text-sm text-gray-600 font-medium">
                  Liberar acesso completo (Homologado / Aprovado)
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleSavePersonal}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <Save size={14} />
                {saving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </div>

            {/* Redefinição de Senha */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <KeyRound size={18} className="text-gray-500" />
                <h3 className="text-sm font-semibold text-gray-700">Redefinir Senha do Tomador</h3>
              </div>
              <p className="text-xs text-gray-400 mb-4">
                Caso o tomador tenha esquecido a senha, redefina por aqui.
              </p>
              <div className="flex gap-4">
                <div className="flex-1">
                  <input
                    type="password"
                    placeholder="Nova senha temporária"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <button
                  onClick={handleResetPassword}
                  disabled={resetLoading || !newPassword}
                  className="px-4 py-2 bg-gray-150 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-all disabled:opacity-40"
                >
                  {resetLoading ? "Salvando..." : "Redefinir Senha"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ABA: DADOS BANCÁRIOS */}
        {activeTab === "bank" && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                Informações Bancárias para Pagamentos
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Banco</label>
                  <select
                    value={bankData.bankName}
                    onChange={(e) =>
                      setBankData({ ...bankData, bankName: e.target.value })
                    }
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
                  <label className={labelClass}>Agência</label>
                  <input
                    value={bankData.bankAgency}
                    onChange={(e) =>
                      setBankData({ ...bankData, bankAgency: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Conta Corrente</label>
                  <input
                    value={bankData.bankAccount}
                    onChange={(e) =>
                      setBankData({ ...bankData, bankAccount: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Chave PIX</label>
                  <input
                    value={bankData.pixKey}
                    onChange={(e) =>
                      setBankData({ ...bankData, pixKey: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleSaveBank}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <Save size={14} />
                {saving ? "Salvando..." : "Salvar Dados Bancários"}
              </button>
            </div>
          </div>
        )}

        {/* ABA: PROJETOS E OPERAÇÕES */}
        {activeTab === "projects" && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-2">
              Projetos Vinculados
            </h3>
            {owner.projects.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">
                Nenhum projeto associado a este tomador no momento.
              </p>
            ) : (
              <div className="space-y-4">
                {owner.projects.map((project) => (
                  <div
                    key={project.id}
                    className="border border-gray-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-gray-150 pb-2">
                      <div>
                        <Link
                          href={`/admin/projetos/${project.id}`}
                          className="font-bold text-emerald-600 hover:underline"
                        >
                          {project.name}
                        </Link>
                        <p className="text-xs text-gray-500 mt-0.5">{project.productCategory}</p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                        Operações
                      </p>
                      {project.operations.length === 0 ? (
                        <p className="text-xs text-gray-450 italic">Nenhuma operação ativa.</p>
                      ) : (
                        <div className="space-y-3">
                          {project.operations.map((op: any) => {
                            const isExpanded = expandedOps.has(op.id);
                            return (
                              <div
                                key={op.id}
                                className="border border-gray-150 rounded-lg bg-gray-50 overflow-hidden"
                              >
                                {/* Cabeçalho da Operação */}
                                <div
                                  onClick={() => toggleOp(op.id)}
                                  className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-100 transition-colors select-none text-xs"
                                >
                                  <div>
                                    <span className="font-bold text-gray-800 text-sm font-mono">{op.operationCode}</span>
                                    <span className="block text-[10px] text-gray-400 mt-0.5">
                                      Captação: {formatBRL(op.fundedAmount)} / {formatBRL(op.totalAmount)}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <StatusBadge status={op.status} />
                                    {isExpanded ? <ChevronDown size={14} className="rotate-180 transition-transform" /> : <ChevronDown size={14} className="transition-transform" />}
                                  </div>
                                </div>

                                {/* Conteúdo Expandido */}
                                {isExpanded && (
                                  <div className="p-3 border-t border-gray-150 bg-white space-y-4 text-xs">
                                    {/* Timeline Logística */}
                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-2">
                                      <p className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">
                                        Acompanhamento Logístico (Track & Trace)
                                      </p>
                                      {op.importLots && op.importLots.length > 0 ? (
                                        <CargoPipeline lots={op.importLots} />
                                      ) : (
                                        <p className="text-gray-450 italic">Nenhum lote logístico registrado.</p>
                                      )}
                                    </div>

                                    {/* Ciclos de Venda */}
                                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-2">
                                      <p className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">
                                        Ciclos de Venda e Margens
                                      </p>
                                      {op.cycles && op.cycles.length > 0 ? (
                                        <div className="space-y-2.5">
                                          {op.cycles.map((cycle: any) => (
                                            <div key={cycle.id} className="bg-white p-2.5 rounded border border-gray-150">
                                              <div className="flex items-center justify-between border-b border-gray-100 pb-1 mb-2 font-bold text-gray-700">
                                                <span>Ciclo {cycle.cycleNumber}</span>
                                                <span className={cycle.status === "COMPLETED" ? "text-emerald-600" : "text-amber-600"}>
                                                  {cycle.status === "COMPLETED" ? "Finalizado" : "Ativo"}
                                                </span>
                                              </div>
                                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                                <div>
                                                  <span className="text-[9px] text-gray-400 uppercase font-semibold">Fat. Bruto</span>
                                                  <span className="block font-bold text-gray-800">{formatBRL(cycle.grossRevenue)}</span>
                                                </div>
                                                <div>
                                                  <span className="text-[9px] text-gray-400 uppercase font-semibold">Cota Tomador</span>
                                                  <span className="block font-bold text-[#DF9A00]">{formatBRL(cycle.companyShare)}</span>
                                                </div>
                                                <div>
                                                  <span className="text-[9px] text-gray-400 uppercase font-semibold">Cota Investidor</span>
                                                  <span className="block font-bold text-gray-800">{formatBRL(cycle.investorShare)}</span>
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
                                        <p className="text-gray-455 italic">Nenhum ciclo financeiro registrado.</p>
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
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABA: DOCUMENTOS */}
        {activeTab === "documents" && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">
              Documentos de Homologação
            </h3>
            <DocumentUpload
              documents={owner.documents}
              categories={docCategories}
              onUpload={handleUpload}
              onDelete={handleDeleteDoc}
              onDownload={handleDownloadDoc}
            />
          </div>
        )}
      </div>
    </div>
  );
}
