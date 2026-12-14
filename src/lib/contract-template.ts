// Modelo de contrato editável (Configurações → Contrato). Texto livre com variáveis
// no formato {{nome_da_variavel}}, substituídas pelos dados do projeto na geração.

export const CONTRACT_VARIABLES: { key: string; label: string }[] = [
  { key: "empresa_razao_social", label: "Razão social da Aptrade (Configurações → Geral)" },
  { key: "empresa_cnpj", label: "CNPJ da Aptrade" },
  { key: "tomador_razao_social", label: "Razão social do tomador" },
  { key: "tomador_cnpj", label: "CNPJ/CPF do tomador" },
  { key: "tomador_responsavel", label: "Responsável do tomador" },
  { key: "tomador_endereco", label: "Endereço do tomador" },
  { key: "investidor_nome", label: "Nome do investidor" },
  { key: "investidor_cpf_cnpj", label: "CPF/CNPJ do investidor" },
  { key: "investidor_endereco", label: "Endereço do investidor" },
  { key: "projeto_nome", label: "Nome do projeto / produto" },
  { key: "produto_categoria", label: "Categoria do produto" },
  { key: "produto_descricao", label: "Descrição do produto" },
  { key: "operacao_codigo", label: "Código da operação (ex.: OP-2026-1234)" },
  { key: "valor_captacao", label: "Meta de captação da operação (R$)" },
  { key: "valor_aporte", label: "Valor do aporte do investidor (R$)" },
  { key: "split_investidor", label: "Participação do investidor no lucro (%)" },
  { key: "prazo_meses", label: "Prazo estimado (meses)" },
  { key: "data_hoje", label: "Data de emissão do contrato" },
];

export const DEFAULT_CONTRACT_TEMPLATE = `CONTRATO DE PARTICIPAÇÃO EM OPERAÇÃO DE IMPORTAÇÃO

Operação {{operacao_codigo}} — {{projeto_nome}}

Pelo presente instrumento particular, de um lado {{empresa_razao_social}}, inscrita no CNPJ sob o nº {{empresa_cnpj}}, doravante denominada APTRADE; de outro lado {{tomador_razao_social}}, inscrita no CNPJ/CPF sob o nº {{tomador_cnpj}}, com sede em {{tomador_endereco}}, neste ato representada por {{tomador_responsavel}}, doravante denominada TOMADORA; e {{investidor_nome}}, inscrito(a) no CPF/CNPJ sob o nº {{investidor_cpf_cnpj}}, residente em {{investidor_endereco}}, doravante denominado(a) INVESTIDOR(A), têm entre si justo e contratado o seguinte:

CLÁUSULA 1ª — DO OBJETO
O presente contrato tem por objeto a participação do(a) INVESTIDOR(A) na operação de importação do produto {{projeto_nome}} (categoria: {{produto_categoria}}), conforme descrito a seguir: {{produto_descricao}}

CLÁUSULA 2ª — DO APORTE
O(A) INVESTIDOR(A) aporta o valor de {{valor_aporte}}, dentro da meta total de captação de {{valor_captacao}} da operação {{operacao_codigo}}.

CLÁUSULA 3ª — DA PARTICIPAÇÃO NOS RESULTADOS
O(A) INVESTIDOR(A) fará jus a {{split_investidor}} do lucro líquido apurado em cada ciclo de venda da operação, após a dedução dos custos de importação, impostos e despesas operacionais.

CLÁUSULA 4ª — DO PRAZO
O prazo estimado da operação é de {{prazo_meses}} meses, podendo variar em função de prazos logísticos, aduaneiros e de comercialização.

CLÁUSULA 5ª — DOS RISCOS
O(A) INVESTIDOR(A) declara ciência de que a operação envolve riscos, incluindo variação cambial, atrasos no desembaraço aduaneiro e risco de não comercialização do lote no prazo estimado.

CLÁUSULA 6ª — DO FORO
Fica eleito o foro da comarca da sede da APTRADE para dirimir quaisquer dúvidas oriundas deste contrato.

E, por estarem justas e contratadas, as partes assinam o presente instrumento.

Data: {{data_hoje}}


_______________________________
{{empresa_razao_social}}


_______________________________
{{tomador_razao_social}}


_______________________________
{{investidor_nome}}`;

/** Substitui {{variavel}} pelos valores; variáveis sem valor viram "________" para preencher à mão. */
export function fillContractTemplate(template: string, values: Record<string, string | null | undefined>): string {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key: string) => {
    const v = values[key.toLowerCase()];
    return v && String(v).trim() ? String(v) : "________";
  });
}

export function formatAddress(p: {
  street?: string | null;
  addressNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  cep?: string | null;
}): string {
  const parts = [
    [p.street, p.addressNumber].filter(Boolean).join(", "),
    p.complement,
    p.neighborhood,
    [p.city, p.state].filter(Boolean).join("/"),
    p.cep ? `CEP ${p.cep.replace(/\D/g, "").replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : null,
  ].filter((x) => x && String(x).trim());
  return parts.join(" — ");
}

/** 00000000000191 → 00.000.000/0001-91; 12345678900 → 123.456.789-00; outros valores ficam como estão. */
export function formatCpfCnpj(value?: string | null): string | null {
  if (!value) return null;
  const d = value.replace(/\D/g, "");
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  return value;
}
