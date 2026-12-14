// Listas já cadastradas para os campos de escolha (país de origem e categoria de produto).

/** Principais origens de importação do Brasil primeiro; depois, os demais em ordem alfabética. */
export const ORIGIN_COUNTRIES: string[] = (() => {
  const top = ["China", "Estados Unidos", "Alemanha", "Índia", "Itália", "Japão", "Coreia do Sul", "Taiwan", "Vietnã", "México"];
  const rest = [
    "África do Sul", "Arábia Saudita", "Argentina", "Austrália", "Áustria", "Bangladesh", "Bélgica", "Bolívia", "Camboja",
    "Canadá", "Chile", "Cingapura", "Colômbia", "Dinamarca", "Egito", "Emirados Árabes Unidos", "Equador", "Eslováquia",
    "Espanha", "Filipinas", "Finlândia", "França", "Grécia", "Holanda (Países Baixos)", "Hong Kong", "Hungria",
    "Indonésia", "Irlanda", "Israel", "Malásia", "Marrocos", "Noruega", "Nova Zelândia", "Paquistão", "Paraguai", "Peru",
    "Polônia", "Portugal", "Reino Unido", "República Tcheca", "Romênia", "Rússia", "Sri Lanka", "Suécia", "Suíça",
    "Tailândia", "Turquia", "Ucrânia", "Uruguai",
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return [...top, ...rest];
})();

/** Categorias de produto mais comuns em importação (somadas às já usadas e às do Radar de Mercado). */
export const DEFAULT_PRODUCT_CATEGORIES: string[] = [
  "Agro e jardinagem",
  "Alimentos e bebidas",
  "Autopeças",
  "Motos e scooters elétricas",
  "Bicicletas e patinetes elétricos",
  "Veículos elétricos e mobilidade",
  "Bolsas, malas e acessórios",
  "Brinquedos",
  "Calçados",
  "Casa e decoração",
  "Celulares e Telefones",
  "Cosméticos e beleza",
  "Eletrodomésticos",
  "Eletrônicos, Áudio e Vídeo",
  "Embalagens",
  "Energia solar",
  "Equipamentos médicos e hospitalares",
  "Esporte e lazer",
  "Ferramentas",
  "Iluminação",
  "Informática",
  "Máquinas e equipamentos industriais",
  "Materiais de construção",
  "Materiais elétricos",
  "Móveis",
  "Papelaria e escritório",
  "Peças e componentes",
  "Pet shop",
  "Produtos químicos",
  "Saúde e bem-estar",
  "Segurança eletrônica",
  "Têxtil e vestuário",
  "Utilidades domésticas",
];

/** Junta listas, remove vazios/duplicados (sem diferenciar maiúsculas e acentos) e ordena. */
export function mergeOptions(...lists: string[][]): string[] {
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const map = new Map<string, string>();
  for (const list of lists) for (const v of list) if (v && v.trim() && !map.has(norm(v))) map.set(norm(v), v.trim());
  return [...map.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
