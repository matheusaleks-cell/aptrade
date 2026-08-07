// Helper compartilhado para geracao de codigos legiveis (ORD-/LOT-/OP-) que dependem
// de uma constraint unique no banco: gera o codigo, tenta criar o registro, e se cair
// em colisao (P2002) gera um novo codigo e tenta de novo, em vez de propagar o erro
// para o usuario ter que clicar "salvar" outra vez manualmente.
export async function createWithUniqueCode<T>(
  generateCode: () => string,
  create: (code: string) => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await create(generateCode());
    } catch (e: any) {
      if (e?.code !== "P2002") throw e;
      lastError = e;
    }
  }
  throw lastError;
}
