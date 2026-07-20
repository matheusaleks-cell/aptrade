"use server";

import { getSession } from "./auth";
import { cnpj as cnpjValidator } from "cpf-cnpj-validator";

// ==================== LOOKUPS EXTERNOS (CEP / CNPJ) ====================
// Disponivel para qualquer usuario autenticado (investidor, tomador, admin)
// preenchendo formularios de cadastro. Sem chave de API - servicos publicos gratuitos.

export interface CepResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

export async function lookupCep(rawCep: string): Promise<{ data?: CepResult; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const cep = rawCep.replace(/\D/g, "");
  if (cep.length !== 8) return { error: "CEP deve ter 8 digitos." };

  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { error: "Nao foi possivel consultar o CEP agora." };
    const json = await res.json();
    if (json.erro) return { error: "CEP nao encontrado." };

    return {
      data: {
        cep: json.cep || cep,
        street: json.logradouro || "",
        neighborhood: json.bairro || "",
        city: json.localidade || "",
        state: json.uf || "",
      },
    };
  } catch {
    return { error: "Erro ao consultar o CEP. Tente novamente." };
  }
}

export interface CnpjResult {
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
  phone: string;
  email: string;
  situacaoCadastral: string;
}

export async function lookupCnpj(rawCnpj: string): Promise<{ data?: CnpjResult; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const cnpj = rawCnpj.replace(/\D/g, "");
  if (cnpj.length !== 14) return { error: "CNPJ deve ter 14 digitos." };
  if (!cnpjValidator.isValid(cnpj)) return { error: "CNPJ invalido (digito verificador nao confere)." };

  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { error: "CNPJ nao encontrado ou servico indisponivel." };
    const json = await res.json();

    return {
      data: {
        companyName: json.razao_social || "",
        tradeName: json.nome_fantasia || "",
        stateRegistration: "",
        cep: json.cep ? String(json.cep) : "",
        street: json.logradouro || "",
        addressNumber: json.numero ? String(json.numero) : "",
        complement: json.complemento || "",
        neighborhood: json.bairro || "",
        city: json.municipio || "",
        state: json.uf || "",
        phone: json.ddd_telefone_1 || "",
        email: json.email || "",
        situacaoCadastral: json.descricao_situacao_cadastral || "",
      },
    };
  } catch {
    return { error: "Erro ao consultar o CNPJ. Tente novamente." };
  }
}
