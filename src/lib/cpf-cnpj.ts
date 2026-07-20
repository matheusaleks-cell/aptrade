import { cpf, cnpj } from "cpf-cnpj-validator";

// Valida CPF ou CNPJ pelo dígito verificador (aceita string vazia/nula como "sem valor",
// já que o campo é opcional na maioria dos cadastros — quem exige obrigatoriedade
// verifica isso antes de chamar esta função).
export function isValidCpfCnpj(value: string | null | undefined): boolean {
  if (!value) return true;
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11) return cpf.isValid(digits);
  if (digits.length === 14) return cnpj.isValid(digits);
  return false;
}
