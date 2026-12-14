"use server";

import { getSession } from "./auth";
import { cnpj as cnpjValidator } from "cpf-cnpj-validator";

// ==================== LOOKUPS EXTERNOS (CEP / CNPJ) ====================
// Disponivel para qualquer usuario autenticado (investidor, tomador, admin)
// preenchendo formularios de cadastro. Sem chave de API - servicos publicos gratuitos.

const LOOKUP_HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; AptradeApp/1.0)", Accept: "application/json" };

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
      // Sem User-Agent a BrasilAPI responde 429 (bloqueio de bots)
      headers: LOOKUP_HEADERS,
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
      // Sem User-Agent a BrasilAPI responde 429 (bloqueio de bots)
      headers: LOOKUP_HEADERS,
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

// ==================== NCM (Nomenclatura Comum do Mercosul) ====================

export interface NcmResult {
  code: string; // 8413.70.10
  description: string;
}

const NCM_FULL = /^\d{4}\.\d{2}\.\d{2}$/;

/** Busca NCMs por palavra (ex.: "bomba") ou por código (ex.: "8413" / "84137010"). Só códigos completos (8 dígitos). */
export async function searchNcm(rawQuery: string, hint?: string): Promise<{ data?: NcmResult[]; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const query = rawQuery.trim();
  if (query.length < 2) return { data: [] };
  const digits = query.replace(/\D/g, "");
  const term = /^[\d.\s]+$/.test(query) ? digits : query;

  try {
    const res = await fetch(`https://brasilapi.com.br/api/ncm/v1?search=${encodeURIComponent(term)}`, {
      signal: AbortSignal.timeout(10000),
      headers: LOOKUP_HEADERS,
    });
    if (!res.ok) return { error: "Serviço de NCM indisponível. Digite o código manualmente." };
    const json = (await res.json()) as { codigo: string; descricao: string }[];
    const seen = new Set<string>();
    const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    // Palavras do nome do produto (ex.: "bomba de vácuo industrial") ordenam por relevância
    const words = norm(hint || query)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4)
      .map((w) => w.replace(/s$/, ""));
    const data = json
      .filter((n) => NCM_FULL.test(n.codigo) && !seen.has(n.codigo) && seen.add(n.codigo))
      .map((n) => {
        const description = n.descricao.replace(/^-+\s*/, "");
        const d = norm(description);
        return { code: n.codigo, description, score: words.filter((w) => d.includes(w)).length };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map(({ code, description }) => ({ code, description }));
    return { data };
  } catch {
    return { error: "Não foi possível consultar o NCM agora. Digite o código manualmente." };
  }
}

/** Confere um NCM de 8 dígitos e devolve a descrição oficial. */
export async function lookupNcm(rawCode: string): Promise<{ data?: NcmResult; error?: string }> {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };
  const digits = rawCode.replace(/\D/g, "");
  if (digits.length !== 8) return { error: "O NCM tem 8 dígitos (ex.: 8413.70.10)." };
  try {
    const res = await fetch(`https://brasilapi.com.br/api/ncm/v1/${digits}`, {
      signal: AbortSignal.timeout(10000),
      headers: LOOKUP_HEADERS,
    });
    if (res.status === 404) return { error: "NCM não encontrado na tabela oficial." };
    if (!res.ok) return { error: "Serviço de NCM indisponível." };
    const n = (await res.json()) as { codigo: string; descricao: string };
    return { data: { code: n.codigo, description: n.descricao.replace(/^-+\s*/, "") } };
  } catch {
    return { error: "Não foi possível conferir o NCM agora." };
  }
}
