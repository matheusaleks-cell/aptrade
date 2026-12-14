"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createProjectOwnerAccount,
  uploadOwnerDocument,
  deleteOwnerDocument,
  approveProjectOwnerAccess,
} from "@/lib/actions-project-owner";
import { lookupCep, lookupCnpj } from "@/lib/actions-lookup";
import { DocumentUpload } from "@/components/DocumentUpload";
import { ShieldCheck, UserPlus, Search, Building2, MapPin } from "lucide-react";

interface OwnerDocument {
  id: string;
  name: string;
  type: string;
  category: string;
  size: string | null;
  createdAt: Date | string;
}

interface Owner {
  id: string;
  name: string;
  companyName: string | null;
  email: string;
  cpfCnpj: string | null;
  phone: string | null;
  address: string | null;
  documents: OwnerDocument[];
}

export function OwnerOnboardingPanel({
  projectId,
  owner,
  ownerApproved,
  docCategories = ["Contrato Social", "Comprovante de Endereço", "Societário", "Outros"],
}: {
  projectId: string;
  owner: Owner | null;
  ownerApproved: boolean;
  docCategories?: string[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [lookingCnpj, setLookingCnpj] = useState(false);
  const [lookingCep, setLookingCep] = useState(false);

  // Form fields
  const [cnpj, setCnpj] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [stateRegistration, setStateRegistration] = useState("");
  const [responsibleName, setResponsibleName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");

  async function handleLookupCnpj() {
    if (!cnpj) return;
    setLookingCnpj(true);
    const res = await lookupCnpj(cnpj);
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
    if (res.data.phone) setPhone(res.data.phone);
    toast.success("Dados do CNPJ preenchidos automaticamente!");
  }

  async function handleLookupCep() {
    if (!cep) return;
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

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData();
    formData.set("companyName", companyName);
    formData.set("name", responsibleName);
    formData.set("email", email);
    formData.set("password", (e.currentTarget.elements.namedItem("password") as HTMLInputElement).value);
    formData.set("cpfCnpj", cnpj);
    formData.set("phone", phone);
    formData.set("tradeName", tradeName);
    formData.set("stateRegistration", stateRegistration);
    formData.set("cep", cep);
    formData.set("street", street);
    formData.set("addressNumber", addressNumber);
    formData.set("complement", complement);
    formData.set("neighborhood", neighborhood);
    formData.set("city", city);
    formData.set("state", state);
    // Legacy field for backwards compatibility
    const fullAddress = street
      ? `${street}, ${addressNumber}${complement ? ` - ${complement}` : ""} — ${neighborhood}, ${city}/${state} — ${cep}`
      : "";
    formData.set("address", fullAddress);

    const res = await createProjectOwnerAccount(projectId, formData);
    setLoading(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Conta do tomador criada com sucesso!");
      router.refresh();
    }
  }

  async function handleApprove() {
    if (!owner) return;
    setApproving(true);
    const res = await approveProjectOwnerAccess(owner.id, projectId);
    setApproving(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Acesso liberado para o tomador.");
      router.refresh();
    }
  }

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";
  const sectionHeaderClass = "flex items-center gap-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3";

  if (!owner) {
    return (
      <form onSubmit={handleCreate} className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <UserPlus size={16} />
          Nenhum tomador cadastrado ainda. Crie a conta para iniciar o cadastro completo.
        </div>

        {/* CNPJ Lookup */}
        <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl space-y-3">
          <p className={sectionHeaderClass}>
            <Building2 size={12} /> Dados do CNPJ (preenchimento automático)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>CNPJ / CPF</label>
              <div className="flex gap-2">
                <input
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  className={inputClass}
                  placeholder="00.000.000/0001-00"
                />
                <button
                  type="button"
                  onClick={handleLookupCnpj}
                  disabled={lookingCnpj || !cnpj}
                  title="Buscar dados pelo CNPJ"
                  className="px-3 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-40 shrink-0"
                >
                  {lookingCnpj ? "..." : <Search size={14} />}
                </button>
              </div>
            </div>
            <div>
              <label className={labelClass}>Razão Social *</label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                className={inputClass}
                placeholder="Nome da empresa"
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
                placeholder="ISENTO se não houver"
              />
            </div>
          </div>
        </div>

        {/* Dados do Responsável */}
        <div className="p-4 border border-gray-100 rounded-xl space-y-3">
          <p className={sectionHeaderClass}>
            <UserPlus size={12} /> Responsável pelo Acesso
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Nome do Responsável *</label>
              <input
                value={responsibleName}
                onChange={(e) => setResponsibleName(e.target.value)}
                required
                className={inputClass}
                placeholder="Nome completo"
              />
            </div>
            <div>
              <label className={labelClass}>Telefone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                placeholder="(11) 99999-0000"
              />
            </div>
            <div>
              <label className={labelClass}>Email de Acesso *</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
                className={inputClass}
                placeholder="email@empresa.com.br"
              />
            </div>
            <div>
              <label className={labelClass}>Senha Provisória *</label>
              <input
                name="password"
                type="password"
                required
                className={inputClass}
                placeholder="Mínimo 8 caracteres"
              />
            </div>
          </div>
        </div>

        {/* Endereço */}
        <div className="p-4 border border-gray-100 rounded-xl space-y-3">
          <p className={sectionHeaderClass}>
            <MapPin size={12} /> Endereço
          </p>
          <div className="flex gap-2 items-end">
            <div className="w-40">
              <label className={labelClass}>CEP</label>
              <input
                value={cep}
                onChange={(e) => setCep(e.target.value)}
                className={inputClass}
                placeholder="00000-000"
              />
            </div>
            <button
              type="button"
              onClick={handleLookupCep}
              disabled={lookingCep || !cep}
              title="Buscar endereço pelo CEP"
              className="mb-0.5 px-3 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors disabled:opacity-40 border border-gray-200"
            >
              {lookingCep ? "..." : <Search size={14} />}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Logradouro</label>
              <input
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className={inputClass}
                placeholder="Rua, Av..."
              />
            </div>
            <div>
              <label className={labelClass}>Número</label>
              <input
                value={addressNumber}
                onChange={(e) => setAddressNumber(e.target.value)}
                className={inputClass}
                placeholder="123"
              />
            </div>
            <div>
              <label className={labelClass}>Complemento</label>
              <input
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                className={inputClass}
                placeholder="Sala, Andar..."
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
            <div className="sm:col-span-2">
              <label className={labelClass}>UF</label>
              <input
                value={state}
                onChange={(e) => setState(e.target.value.toUpperCase())}
                maxLength={2}
                className={`${inputClass} uppercase`}
                placeholder="SP"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {loading ? "Criando..." : "Criar Conta e Iniciar Cadastro"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className={labelClass}>Empresa</p>
          <p className="text-gray-800 font-medium">{owner.companyName || "—"}</p>
        </div>
        <div>
          <p className={labelClass}>Responsável</p>
          <p className="text-gray-800 font-medium">{owner.name}</p>
        </div>
        <div>
          <p className={labelClass}>Email</p>
          <p className="text-gray-800">{owner.email}</p>
        </div>
        <div>
          <p className={labelClass}>CNPJ / CPF</p>
          <p className="text-gray-800">{owner.cpfCnpj || "—"}</p>
        </div>
        {owner.address && (
          <div className="sm:col-span-2">
            <p className={labelClass}>Endereço</p>
            <p className="text-gray-800">{owner.address}</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg border border-gray-100 bg-gray-50">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className={ownerApproved ? "text-emerald-500" : "text-amber-500"} />
          <span className="text-sm font-medium text-gray-700">
            {ownerApproved
              ? "Cadastro da empresa conferido pela Aptrade"
              : "Cadastro ainda não conferido — confira os dados e os documentos da empresa abaixo (o tomador já entra no portal com o usuário gerado)"}
          </span>
        </div>
        {!ownerApproved && (
          <button
            onClick={handleApprove}
            disabled={approving}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {approving ? "Salvando..." : "Marcar cadastro como conferido"}
          </button>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold text-gray-700 mb-3">Documentos da Empresa</p>
        <DocumentUpload
          documents={owner.documents}
          categories={docCategories}
          onUpload={(data) =>
            uploadOwnerDocument({ ...data, userId: owner.id, projectId })
          }
          onDelete={(id) => deleteOwnerDocument(id, projectId)}
        />
      </div>
    </div>
  );
}
