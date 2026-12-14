// Tipos de documento da fase documental de um projeto aprovado.
// O "key" é gravado em Document.category.

export interface ProjectDocType {
  key: string;
  label: string;
  hint?: string;
  /** Fase da operação que só avança com este documento anexado */
  requiredFor?: "OPEN" | "IN_PROGRESS" | "SOLD";
}

export interface ProjectDocGroup {
  id: string;
  title: string;
  types: ProjectDocType[];
}

export const PROJECT_DOC_GROUPS: ProjectDocGroup[] = [
  {
    id: "contrato",
    title: "Contrato e comprovantes",
    types: [
      { key: "Contrato", label: "Contrato", hint: "Gerado pelo modelo ou anexado (PDF assinado).", requiredFor: "OPEN" },
      { key: "Comprovante de Aporte", label: "Comprovante de aporte", hint: "PIX/TED do investidor.", requiredFor: "IN_PROGRESS" },
      { key: "Comprovante de Pagamento", label: "Comprovante de pagamento ao fornecedor" },
    ],
  },
  {
    id: "compra",
    title: "Documentos de compra",
    types: [
      { key: "Proforma Invoice", label: "Proforma invoice", requiredFor: "IN_PROGRESS" },
      { key: "Commercial Invoice", label: "Commercial invoice" },
      { key: "Packing List", label: "Packing list" },
    ],
  },
  {
    id: "embarque",
    title: "Documentos de embarque",
    types: [
      { key: "BL / AWB", label: "BL / AWB (conhecimento de embarque)" },
      { key: "Certificado de Origem", label: "Certificado de origem" },
      { key: "Seguro de Carga", label: "Apólice de seguro da carga" },
    ],
  },
  {
    id: "aduaneiro",
    title: "Documentos aduaneiros",
    types: [
      { key: "DI / DUIMP", label: "DI / DUIMP", requiredFor: "SOLD" },
      { key: "Comprovante de Impostos", label: "Comprovantes de impostos" },
      { key: "Nota Fiscal de Entrada", label: "Nota fiscal de entrada" },
    ],
  },
];

/** Rótulo curto da fase que exige o documento */
export const REQUIRED_PHASE_LABEL: Record<NonNullable<ProjectDocType["requiredFor"]>, string> = {
  OPEN: "Obrigatório para abrir a captação",
  IN_PROGRESS: "Obrigatório para iniciar a importação",
  SOLD: "Obrigatório para marcar como vendida",
};

/** Documentos exigidos para a operação entrar em cada status */
export function requiredDocsFor(status: string): ProjectDocType[] {
  return PROJECT_DOC_GROUPS.flatMap((g) => g.types).filter((t) => t.requiredFor === status);
}

export const PROJECT_DOC_CATEGORIES = PROJECT_DOC_GROUPS.flatMap((g) => g.types.map((t) => t.key));
