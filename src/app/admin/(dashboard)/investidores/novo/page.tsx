"use client";

import { useState } from "react";
import { createInvestor } from "@/lib/actions-investors";
import { getActionError } from "@/lib/safe-action-client";
import { lookupCep, lookupCnpj } from "@/lib/actions-lookup";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserPlus, CheckCircle, AlertCircle, Search, Building2, MapPin } from "lucide-react";
import { BRAZILIAN_BANKS } from "@/lib/banks";

export default function NovoInvestidorPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [personType, setPersonType] = useState("PF");
  const [cpfCnpj, setCpfCnpj] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [stateRegistration, setStateRegistration] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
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
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    const result = await createInvestor({
      name: formData.get("name") as string,
      email: formData.get("email") as string,
      password: formData.get("password") as string,
      cpfCnpj: (formData.get("cpfCnpj") as string) || null,
      phone: (formData.get("phone") as string) || null,
      rg: (formData.get("rg") as string) || null,
      personType: (formData.get("personType") as string) || "PF",
      address: (formData.get("address") as string) || null,
      cep: (formData.get("cep") as string) || null,
      street: (formData.get("street") as string) || null,
      addressNumber: (formData.get("addressNumber") as string) || null,
      complement: (formData.get("complement") as string) || null,
      neighborhood: (formData.get("neighborhood") as string) || null,
      city: (formData.get("city") as string) || null,
      state: (formData.get("state") as string) || null,
      companyName: (formData.get("companyName") as string) || null,
      tradeName: (formData.get("tradeName") as string) || null,
      stateRegistration: (formData.get("stateRegistration") as string) || null,
      profession: (formData.get("profession") as string) || null,
      bankName: (formData.get("bankName") as string) || null,
      bankAgency: (formData.get("bankAgency") as string) || null,
      bankAccount: (formData.get("bankAccount") as string) || null,
      pixKey: (formData.get("pixKey") as string) || null,
      approved: formData.get("approved") === "true",
    });

    const error = getActionError(result);
    if (error) {
      setMessage({ type: "error", text: error });
      setLoading(false);
    } else {
      setMessage({ type: "success", text: "Investidor criado com sucesso!" });
      setLoading(false);
      setTimeout(() => {
        router.push("/admin/investidores");
      }, 1500);
    }
  }

  const inputClass =
    "w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";

  function handleAutofill() {
    const rand = Math.random().toString(36).slice(2, 7);
    setPersonType("PJ");
    setCpfCnpj("02.404.914/0001-44");
    setCompanyName("APTRADE IMPORTACAO E EXPORTACAO LTDA");
    setTradeName("APTRADE");
    setStateRegistration("123456789");
    setCep("01311-200");
    setStreet("Avenida Paulista");
    setAddressNumber("1000");
    setComplement("Sala 1502");
    setNeighborhood("Bela Vista");
    setCity("São Paulo");
    setState("SP");

    setTimeout(() => {
      const setVal = (id: string, val: string) => {
        const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el) el.value = val;
      };
      setVal("name", "Investidor de Teste " + rand.toUpperCase());
      setVal("email", `teste.investidor.${rand}@aptrade.com.br`);
      setVal("password", "teste123");
      setVal("phone", "(11) 98765-4321");
      setVal("rg", "12.345.678-9");
      setVal("profession", "Empresário");
      setVal("bankName", "341 - Itaú Unibanco S.A.");
      setVal("bankAgency", "0123");
      setVal("bankAccount", "98765-4");
      setVal("pixKey", `teste.investidor.${rand}@aptrade.com.br`);
      setVal("bankReferences", "Referência Itaú agência 0123");
      setVal("commercialRefs", "Fornecedor XYZ ltda");
    }, 50);

    toast.success("Dados de teste preenchidos!");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/investidores"
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft size={20} className="text-gray-500" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Novo Investidor</h1>
            <p className="text-sm text-gray-500 mt-1">
              Cadastre um novo investidor na plataforma
            </p>
          </div>
        </div>
        {process.env.NODE_ENV !== "production" && (
          <button
            type="button"
            onClick={handleAutofill}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-medium transition-colors"
          >
            Preencher Teste
          </button>
        )}
      </div>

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

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Dados Obrigatorios
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="name" className={labelClass}>
                Nome *
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                className={inputClass}
                placeholder="Nome completo"
              />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>
                Email *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                className={inputClass}
                placeholder="email@exemplo.com"
              />
            </div>
            <div>
              <label htmlFor="password" className={labelClass}>
                Senha *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                className={inputClass}
                placeholder="Minimo 6 caracteres"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Dados Pessoais
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="phone" className={labelClass}>
                Telefone
              </label>
              <input
                id="phone"
                name="phone"
                type="text"
                className={inputClass}
                placeholder="(00) 00000-0000"
              />
            </div>
            <div>
              <label className={labelClass}>Tipo de Pessoa</label>
              <select
                name="personType"
                value={personType}
                onChange={(e) => setPersonType(e.target.value)}
                className={inputClass}
              >
                <option value="PF">Pessoa Física</option>
                <option value="PJ">Pessoa Jurídica</option>
              </select>
            </div>
            <div>
              <label htmlFor="cpfCnpj" className={labelClass}>
                {personType === "PJ" ? "CNPJ" : "CPF"}
              </label>
              <div className="flex gap-2">
                <input
                  id="cpfCnpj"
                  name="cpfCnpj"
                  type="text"
                  value={cpfCnpj}
                  onChange={(e) => setCpfCnpj(e.target.value)}
                  className={inputClass}
                  placeholder={personType === "PJ" ? "00.000.000/0000-00" : "000.000.000-00"}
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
              <label htmlFor="rg" className={labelClass}>
                RG
              </label>
              <input
                id="rg"
                name="rg"
                type="text"
                className={inputClass}
                placeholder="RG"
              />
            </div>
            <div>
              <label htmlFor="profession" className={labelClass}>
                Profissao
              </label>
              <input
                id="profession"
                name="profession"
                type="text"
                className={inputClass}
                placeholder="Profissao"
              />
            </div>
          </div>

          {personType === "PJ" && (
            <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                <Building2 size={13} /> Dados da Empresa
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Razão Social</label>
                  <input name="companyName" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} placeholder="Razão social" />
                </div>
                <div>
                  <label className={labelClass}>Nome Fantasia</label>
                  <input name="tradeName" type="text" value={tradeName} onChange={(e) => setTradeName(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Inscrição Estadual</label>
                  <input name="stateRegistration" type="text" value={stateRegistration} onChange={(e) => setStateRegistration(e.target.value)} className={inputClass} placeholder="ISENTO se não houver" />
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
              <MapPin size={13} /> Endereço
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>CEP</label>
                <div className="flex gap-2">
                  <input name="cep" type="text" value={cep} onChange={(e) => setCep(e.target.value)} className={inputClass} placeholder="00000-000" />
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
                <input name="street" type="text" value={street} onChange={(e) => setStreet(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Número</label>
                <input name="addressNumber" type="text" value={addressNumber} onChange={(e) => setAddressNumber(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Complemento</label>
                <input name="complement" type="text" value={complement} onChange={(e) => setComplement(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Bairro</label>
                <input name="neighborhood" type="text" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Cidade</label>
                <input name="city" type="text" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>UF</label>
                <input name="state" type="text" maxLength={2} value={state} onChange={(e) => setState(e.target.value.toUpperCase())} className={`${inputClass} uppercase`} />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Dados Bancarios
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="bankName" className={labelClass}>
                Banco
              </label>
              <select
                id="bankName"
                name="bankName"
                className={inputClass}
                defaultValue=""
              >
                <option value="" disabled>Selecione um banco</option>
                {BRAZILIAN_BANKS.map((b) => (
                  <option key={b.code} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bankAgency" className={labelClass}>
                Agencia
              </label>
              <input
                id="bankAgency"
                name="bankAgency"
                type="text"
                className={inputClass}
                placeholder="Agencia"
              />
            </div>
            <div>
              <label htmlFor="bankAccount" className={labelClass}>
                Conta
              </label>
              <input
                id="bankAccount"
                name="bankAccount"
                type="text"
                className={inputClass}
                placeholder="Conta corrente"
              />
            </div>
            <div>
              <label htmlFor="pixKey" className={labelClass}>
                Chave PIX
              </label>
              <input
                id="pixKey"
                name="pixKey"
                type="text"
                className={inputClass}
                placeholder="Chave PIX"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Referencias
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bankReferences" className={labelClass}>
                Referencias Bancarias
              </label>
              <textarea
                id="bankReferences"
                name="bankReferences"
                rows={3}
                className={inputClass}
                placeholder="Referencias bancarias"
              />
            </div>
            <div>
              <label htmlFor="commercialRefs" className={labelClass}>
                Referencias Comerciais
              </label>
              <textarea
                id="commercialRefs"
                name="commercialRefs"
                rows={3}
                className={inputClass}
                placeholder="Referencias comerciais"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/investidores"
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            <UserPlus size={14} />
            {loading ? "Criando..." : "Criar Investidor"}
          </button>
        </div>
      </form>
    </div>
  );
}
