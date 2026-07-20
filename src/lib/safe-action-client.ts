// Extrai uma mensagem de erro legível do resultado de uma next-safe-action,
// unificando os 3 formatos possíveis: erro de negócio (data.error), erro de
// validação Zod (validationErrors) e erro inesperado do servidor (serverError).
export function getActionError(result: {
  data?: { error?: string } | any;
  serverError?: string;
  validationErrors?: unknown;
}): string | null {
  if (result?.serverError) return result.serverError;
  if (result?.validationErrors) return "Dados inválidos. Verifique os campos e tente novamente.";
  if (result?.data && typeof result.data === "object" && "error" in result.data && result.data.error) {
    return result.data.error as string;
  }
  return null;
}
