# Documentação Completa da Plataforma APTRADE

> **Este documento é a fonte única e obrigatória de verdade sobre a plataforma.**
> Ele deve refletir **100%** do que existe implementado — nenhuma função, tela, regra de negócio, modelo de dados ou fluxo pode ficar de fora.
> **Regra imutável:** toda vez que uma nova função ou funcionalidade for adicionada ao app, este documento DEVE ser atualizado na mesma tarefa. Isso vale para qualquer pessoa ou agente (humano ou IA) que altere o código. Ver seção 13.

Última atualização completa: 2026-07-10 (varredura integral do código-fonte + aplicação e verificação das Fases 0-7 do `PLANO_IMPLEMENTACAO_GRATUITO.md` — ver seção 12).
Atualização incremental: 2026-07-11 (fluxo pós-simulação — aceite dos dois lados, cadastro inline com convite por link, cobranças pontuais e linha do tempo do projeto — ver seções 4, 9 e 11).
Atualização incremental: 2026-07-13 (área unificada de usuários cadastrados `/admin/usuarios` com ficha 360° — ver seções 3, 6 e 11).
Atualização incremental: 2026-07-13 (correções pós-revisão: aceite direto para simulação só-com-Lead, backfill na migration do fluxo pós-simulação, tela do tomador lendo o lado certo do status, toasts consistentes com aceite parcial, mimeType real do comprovante, cadastro inline pré-validado, sessão de convite com userAgent, `user-stats.ts` compartilhado, limites de `take` na ficha 360°, e `convertLeadToInvestor` migrado para convite por link).
Atualização incremental: 2026-07-13 (incidente real: `npm run seed` rodado sem querer contra o Turso de produção apagou usuários/projetos/investimentos e recriou o admin com 2FA resetado — corrigido adicionando trava de confirmação explícita em `prisma/seed.mts`; migration `pos_simulacao_fluxo` também aplicada manualmente no Turso, que estava atrasado nela).
Auditoria de verificação: 2026-07-20 (varredura completa de todas as rotas admin/investidor/tomador, integrações e configuração contra o código real — corrigidas divergências na seção 2 (PDF), seção 6 (`/admin/configuracoes`, `/admin/crm/clientes`, `/admin/vendas`, `/admin/importacao/lotes`, `/admin/projetos`, dashboard), seção 7 (Perfil/Portfólio do investidor), seção 8 (Documentos/Projetos do tomador) e seção 11 (`convertLeadToInvestor`, `getContractDocument`); débito técnico novo listado na seção 12 — ver essa seção para a lista completa).
Atualização incremental: 2026-07-20 (execução dos gaps reais remanescentes do `PLANO_IMPLEMENTACAO_GRATUITO.md`, Fases 5-7: janela de tolerância TOTP, auditoria de código de recuperação, `riskLevel`/`ownerRating` e `contractedRate` conectados à UI pela primeira vez, `Investment.pixTxid` adicionado, 5 testes de integração novos — ver seções 4, 6, 7, 11 e o changelog da seção 12).
Atualização incremental: 2026-07-20 (a conta demo `admin@aptrade.com.br` ficava presa em loop redirecionando para `/admin/seguranca` porque tinha `totpEnabled=false` — o enforcement de 2FA obrigatório do `src/proxy.ts` a barrava do resto do painel em todo login. Adicionada isenção nominal para esse e-mail, ativa só fora de produção — ver seção 12).

---

## 1. Resumo Executivo

A **APTRADE** é uma plataforma fintech de captação e gestão de investimentos coletivos aplicados a **operações de importação** (compra de mercadorias no exterior, nacionalização, revenda no Brasil e distribuição de lucro entre investidor e "dono do projeto"/tomador). O sistema tem três perfis de usuário — **Administrador**, **Investidor** e **Dono de Projeto (Tomador)** — todos autenticados na mesma tabela `User`, diferenciados pelo campo `role`.

A plataforma cobre o ciclo completo do negócio:
1. **Simulação** de viabilidade (custos de importação, impostos, margem, projeção de reinvestimento em lotes sucessivos).
2. **Aceite da simulação** → criação automática de um projeto de captação (`FundingProject` + `FundingOperation`).
3. **Captação** de investidores (KYC, aportes, limite CVM).
4. **Operação logística**: lotes de importação (`ImportLot`), custos de nacionalização, fornecedores.
5. **Vendas** dos lotes e fechamento de **ciclos financeiros** (`OperationCycle`) com split de lucro investidor/empresa.
6. **Distribuição financeira**: extratos, saques (PIX), contratos.
7. **CRM** (leads, funil comercial, clientes/pedidos de venda B2B/B2C).
8. **Configuração, auditoria e conformidade** (parâmetros fiscais, segurança, LGPD).

Não existe página de marketing pública: a raiz (`/`) sempre redireciona para `/login`.

---

## 2. Stack Técnica

> ⚠️ O arquivo `AGENTS.md` do repositório avisa explicitamente: **esta NÃO é a versão "padrão" de Next.js/ecossistema que um modelo já treinado conhece.** Há mudanças de convenção (ex.: `src/proxy.ts` no lugar de `middleware.ts`) e é obrigatório consultar `node_modules/next/dist/docs/` antes de escrever código novo nessas áreas.

### Linguagem e runtime
- **TypeScript** (`^5`), modo `strict: true`, `target: ES2017`, `moduleResolution: bundler`.
- **Node.js** rodando sobre **Next.js 16.2.9** com **App Router** (diretório `src/app`).
- **React 19.2.4** / **react-dom 19.2.4**.

### Framework e build
- **Next.js 16** — Server Components por padrão, Server Actions (`"use server"`) como camada de API (não há REST/GraphQL tradicional; a única `route.ts` do projeto é `src/app/api/logout/route.ts`).
- `next.config.ts`: usa `@serwist/next` para gerar o Service Worker (PWA) e `serverExternalPackages: ["better-sqlite3"]` (evita que o bundler tente empacotar o binário nativo do SQLite).
- **Middleware**: o arquivo é `src/proxy.ts` (não `middleware.ts` — convenção alterada nesta versão do Next.js), com `matcher: ["/investidor/:path*", "/admin/:path*"]`. Faz apenas checagem grosseira de presença de cookie (`aptrade-token`) e redireciona para login; a validação fina de `role` acontece nos `layout.tsx` de cada área (Server Components).
- Scripts (`package.json`): `dev` (`next dev`), `build` (`prisma generate && next build --webpack` — build força o bundler **Webpack**, não Turbopack, apesar do `turbopack.root` configurado para dev), `start`, `lint` (ESLint 9 flat config), `seed` (`npx tsx prisma/seed.mts`), `test` (`vitest run`).
  - ⚠️ **`seed` conecta no Turso (produção) sempre que `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` estiverem no `.env`** (mesma detecção automática de `src/lib/prisma.ts`) e apaga **todos** os usuários/projetos/operações/investimentos/ciclos/KYC antes de recriar dados fixos de demo. Por isso exige confirmação explícita: `npm run seed -- --confirm-turso` (ou `SEED_CONFIRM_TURSO=1`) — sem isso, aborta com `exit(1)` sem tocar no banco. Para popular o banco local, remova as credenciais do Turso do `.env` antes de rodar.

### Banco de dados / ORM
- **Prisma `^7.8.0`**, cliente customizado gerado em `src/generated/prisma/` (não o pacote padrão `@prisma/client` — outra particularidade desta versão da stack).
- **SQLite** como `datasource` declarado no schema.
- `src/lib/prisma.ts` implementa um **adapter duplo** conforme as credenciais de ambiente:
  - **Turso (Remoto)**: se `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` estiverem definidos (e não estiver em ambiente de testes), usa `@prisma/adapter-libsql` (banco libSQL remoto) tanto em produção quanto em desenvolvimento local.
  - **SQLite (Local / Testes)**: usa `@prisma/adapter-better-sqlite3` apontando para `dev.db` na raiz do projeto caso as credenciais do Turso não estejam no ambiente ou para o ambiente de testes. Carregado via `require()` dinâmico para evitar que o bundler inclua o binário nativo de SQLite em produção.
  - Padrão `globalForPrisma` para evitar múltiplas instâncias em hot-reload.

### Autenticação e segurança
- Solução **100% customizada** (sem NextAuth/Clerk/etc.): `jsonwebtoken` + `bcryptjs`, cookie `httpOnly` chamado `aptrade-token` (`src/lib/auth.ts`).
- Sessões persistidas na tabela `Session` (permite revogação manual — "encerrar sessão"/"desconectar todos os dispositivos").
- Bloqueio de conta por tentativas de login (lockout configurável via `SystemConfig`).
- **Autenticação de Duas Etapas (2FA - TOTP):** Gerenciamento self-service de 2FA TOTP (ativação, confirmação via token de 6 dígitos, 10 códigos de recuperação e desativação) e fluxo de login em duas etapas integrado nos portais do Investidor e do Administrador.
- **Rate Limiting de Login:** Controle deslizante de requisições por IP de origem utilizando `@upstash/ratelimit` com comportamento *fail-open* seguro (login livre caso o Redis esteja inacessível).


### UI / estilo
- **Tailwind CSS v4** (`@tailwindcss/postcss`), tema com CSS variables (`globals.css`), fonte **Geist** via Google Fonts.
- **UI kit próprio** em `src/components/ui/`, no padrão **shadcn** (`components.json`, estilo `base-nova`), mas construído sobre **`@base-ui/react`** (não Radix, que é o que a maioria dos tutoriais/treinamento de shadcn usa — outra particularidade desta stack a respeitar em novos componentes) + `class-variance-authority` + `tailwind-merge`/`clsx` (helper `cn()`).
- Ícones: `lucide-react`.
- Gráficos: **Recharts** (`^3.8.1`).
- Toasts: `sonner`.
- Formulários: `react-hook-form` + `@hookform/resolvers` + **Zod** (`^4`) — usado em alguns formulários (ex.: configurações, senha), mas **não** em todas as server actions (muitas fazem validação manual — ver seção 12).
- Inputs monetários/percentuais customizados (`CurrencyInput`, `PercentInput`) com máscara em centavos e conversão de escala fração/inteiro.
- Datas: `date-fns` + `react-day-picker` (locale `pt-BR`).
- Máscaras de CPF/CNPJ/telefone/moeda: `src/lib/masks.ts` (duplica parcialmente lógica presente em `CurrencyInput.tsx`).

### PWA / Service Worker
- `@serwist/next` + `serwist`. `src/app/manifest.ts` define o manifest (nome "Aptrade Funding — Área do Investidor", `start_url: /investidor`, tema dourado `#F5C400`/fundo `#060813`).
- `src/app/sw.ts`: estratégias de cache diferenciadas — `NetworkFirst` para navegação em `/investidor/*`, `NetworkOnly` para toda requisição `POST`/`/api`/dados do Next (**nunca cacheia dados financeiros**), cache padrão do Serwist para assets estáticos, fallback offline em `/~offline` quando não há rede.
- `src/app/~offline/page.tsx`: página estática exibida offline, com aviso de segurança de que saldos não são exibidos sem conexão.

### Geração de PDF / documentos
- **Geração de PDF no Servidor — implementada, porém desconectada (código morto):** existe um pipeline completo com `@react-pdf/renderer` (`src/lib/pdf/generator.ts`: `generateExtratoPdfBuffer`, `generateInformePdfBuffer`, `generateSimulacaoPdfBuffer`, `generateContratoPdfBuffer`, e os templates `ExtratoPDF.tsx`/`InformeRendimentosPDF.tsx`/`PropostaSimulacaoPDF.tsx`/`ContratoPDF.tsx`), mas **nenhuma dessas funções é chamada em lugar nenhum do código** (auditoria de 2026-07-20). Na prática, todo "PDF" que o usuário final gera hoje é impressão do navegador via `window.print()`/`window.open()`+`document.write()`: extrato (`StatementContainer.tsx`), Informe de Rendimentos (`ProfileContainer.tsx`), proposta de simulação (`SimuladorClient.tsx` do admin, `SimulationProposals.tsx` do investidor, `PropostasList.tsx` do tomador). O contrato assinado não passa por `ContratoPDF.tsx`: `uploadContractForInvestor` recebe um PDF pronto enviado manualmente pelo admin (base64) e sobe direto pro R2. Ver débito técnico na seção 12.
- **Storage Externo com Cloudflare R2:** A gestão de documentos societários, KYC, comprovantes de depósitos e contratos assinados foi migrada de base64 no SQLite para armazenamento físico em buckets S3-compatíveis no Cloudflare R2, utilizando presigned URLs temporárias de 5 minutos geradas via SDK S3 oficial para proteção estrutural contra IDOR. `scripts/migrate-docs-to-r2.mts` faz a migração one-shot dos registros antigos (`base64Data` preenchido → `storageKey` no R2), sem dry-run/rollback.


### Testes
- **Vitest** (`^4.1.9`) + `@vitejs/plugin-react` + `vite-tsconfig-paths`. Ambiente `node`, globals habilitados.
- Único arquivo de teste hoje: `src/lib/calculations.test.ts`, cobrindo `calcNationalization`, `calcProfitSplit`, `calcReinvestment` e `calcFixedReturn` (ver seção 8). `prismock` está instalado como dependência de dev (mock de Prisma para testes de integração), mas não há testes que o utilizem atualmente.
- Não há testes de componentes React nem testes E2E.

### Variáveis de ambiente
- `.env`: `DATABASE_URL`.
- `.env.local`: `VERCEL_OIDC_TOKEN` (indica deploy na Vercel).
- Produção usa adicionalmente `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` (lidos em `src/lib/prisma.ts`).
- `JWT_SECRET` é lido em `src/lib/auth.ts` com fallback hardcoded (`"aptrade-secret-key-change-in-production"`) — **deve ser configurado em produção**, o fallback é apenas para desenvolvimento.

---

## 3. Estrutura de Pastas

```
src/
├── app/
│   ├── admin/
│   │   ├── login/page.tsx                       — login exclusivo do ADMIN
│   │   └── (dashboard)/                          — grupo de rotas protegido (role ADMIN)
│   │       ├── layout.tsx                        — checa sessão/role, monta Sidebar/Header
│   │       ├── page.tsx + AdminCharts.tsx         — dashboard geral
│   │       ├── aportes/                          — fila de confirmação de investimentos
│   │       ├── configuracoes/                    — parâmetros globais do sistema (9 abas)
│   │       ├── crm/clientes/                     — clientes B2B/B2C
│   │       ├── crm/funil/                        — funil de leads
│   │       ├── financeiro/                       — painel financeiro consolidado
│   │       ├── fornecedores/                     — cadastro de fornecedores
│   │       ├── importacao/lotes/                  — pipeline de lotes físicos
│   │       ├── investidores/                     — CRUD + KYC de investidores
│   │       ├── operacoes/                        — operações de captação (status, custos, ciclos)
│   │       ├── projetos/                         — projetos de captação + onboarding de tomador
│   │       ├── relatorios/                       — 7 relatórios administrativos
│   │       ├── saques/                           — fila de aprovação de saques
│   │       ├── simulador/                        — motor de simulação/projeção
│   │       ├── tomadores/                        — CRUD de donos de projeto
│   │       ├── usuarios/                         — ficha 360° unificada (investidor+tomador+admin)
│   │       └── vendas/                           — pedidos de venda (SalesOrder)
│   ├── api/logout/route.ts                       — único Route Handler do app (POST logout)
│   ├── investidor/                               — portal do Investidor (role INVESTOR)
│   │   ├── layout.tsx, page.tsx (dashboard)
│   │   ├── documentos/, extrato/, notificacoes/
│   │   ├── oportunidades/ (+ [id]/InvestForm.tsx)
│   │   ├── perfil/ (ProfileContainer.tsx)
│   │   ├── portfolio/ (+ [id]/ContractSign.tsx, InvestmentSettings.tsx)
│   │   ├── saques/, simulador/
│   ├── dono-projeto/(dashboard)/                 — portal do Tomador (role PROJECT_OWNER)
│   │   ├── layout.tsx, page.tsx (dashboard/onboarding)
│   │   ├── documentos/, extrato/, notificacoes/, perfil/
│   │   ├── projetos/ (+ [id]/page.tsx, PropostasList.tsx)
│   │   └── simulador/
│   ├── login/page.tsx                            — login unificado INVESTOR/PROJECT_OWNER
│   ├── definir-senha/page.tsx + DefinirSenhaForm.tsx — ativação de acesso via token de convite (cadastro inline no simulador)
│   ├── page.tsx                                  — redirect("/login")
│   ├── ~offline/page.tsx                         — fallback PWA offline
│   ├── layout.tsx, globals.css, manifest.ts, sw.ts
├── components/                                   — componentes compartilhados entre portais
│   ├── account/ (NotificationPrefsPanel, PrivacyPanel, SessionsPanel)
│   ├── inputs/ (CurrencyInput, PercentInput)
│   ├── ui/ (button, calendar, checkbox, input, popover, select, tabs, tooltip — Base UI)
│   └── ... (BottomNav, Header, Sidebar, StatCard, StatusBadge, gráficos, etc. — ver seção 9)
├── generated/prisma/                              — cliente Prisma customizado (gerado, não editar)
├── lib/
│   ├── actions.ts                                 — arquivo principal de server actions (1726 linhas)
│   ├── actions-account.ts                         — conta, sessões, LGPD
│   ├── actions-2fa.ts                               — 2FA TOTP (enroll/confirm/disable, reset por admin)
│   ├── actions-crm.ts                              — leads e clientes
│   ├── actions-cycles.ts                           — vendas de ciclo e fechamento financeiro
│   ├── actions-financial.ts                        — painel financeiro agregado
│   ├── actions-import-lots.ts                      — lotes de importação
│   ├── actions-investors.ts                        — CRUD admin de investidores
│   ├── actions-invite.ts                           — cadastro inline (simulador) + convite de acesso via link
│   ├── actions-lookup.ts                           — integrações externas (CEP/CNPJ)
│   ├── actions-payments.ts                         — cobranças pontuais (PaymentRequest) + comprovantes
│   ├── actions-project-owner.ts                    — ciclo de vida do tomador (763 linhas)
│   ├── actions-reports.ts                          — relatórios (somente leitura)
│   ├── actions-sales.ts                            — pedidos de venda
│   ├── actions-simulations.ts                       — simulador → aceite dos dois lados → conversão em projeto
│   ├── actions-suppliers.ts                        — fornecedores
│   ├── actions-timeline.ts                          — linha do tempo do projeto (ProjectTimelineEvent)
│   ├── audit.ts                                    — trilha de auditoria (AuditLog)
│   ├── audit-actions.ts                            — constantes de ação para logAudit() (AUDIT.*)
│   ├── auth.ts                                     — JWT, sessão, hash de senha, lockout
│   ├── banks.ts                                    — lista de bancos brasileiros
│   ├── calculations.ts                             — motor de cálculo fiscal/financeiro
│   ├── calculations.test.ts                        — testes unitários do motor de cálculo
│   ├── cpf-cnpj.ts                                 — validação de dígito verificador (cpf-cnpj-validator)
│   ├── doc-categories.ts                           — parse de categorias de documento configuráveis
│   ├── email/templates.tsx                         — templates de e-mail transacional (react-email)
│   ├── exchange.ts                                 — cotação USD/BRL (server, com cache)
│   ├── holidays.ts                                 — feriados nacionais (cálculo do prazo D+5 de desistência)
│   ├── import-lot-status.ts                        — máquina de estados de lotes
│   ├── inngest.ts                                  — client do Inngest (separado do route handler)
│   ├── masks.ts                                    — máscaras de formulário
│   ├── notify.ts                                   — helper unificado in-app + e-mail + push
│   ├── pdf/                                        — templates @react-pdf/renderer + generator.ts
│   ├── pix.ts                                      — geração de BR Code PIX estático (pix-utils)
│   ├── prisma.ts                                   — singleton do Prisma Client (dual adapter)
│   ├── rate-limiter.ts                             — rate limit de login via Upstash (fail-open)
│   ├── safe-action.ts                              — builders next-safe-action (adminAction/investorAction/authAction)
│   ├── safe-action-client.ts                        — helper client-side p/ desempacotar SafeActionResult
│   ├── storage.ts                                  — storage de documentos (R2 + mock local em .local-storage/)
│   ├── totp.ts                                     — authenticator do otplib centralizado (janela de tolerância window:1)
│   ├── user-stats.ts                                — computeInvestorStats/computeOwnerStats, compartilhado por 3 telas
│   ├── __tests__/actions.test.ts                    — testes de integração (banco SQLite real e descartável)
│   └── utils.ts                                    — helper cn()
├── instrumentation.ts                               — registra os sentry.*.config.ts no boot do Next.js
└── proxy.ts                                        — roda em runtime Node.js; auth por cookie + 2FA obrigatório p/ ADMIN (exceto conta demo `admin@aptrade.com.br` fora de produção)

e2e/                                                 — testes E2E (Playwright): constants.ts, helpers.ts, *.spec.ts
scripts/seed-e2e.mts                                 — popula e2e.db (banco descartável) para os testes E2E
.github/workflows/ci.yml                             — CI: typecheck + testes unitários + testes E2E
```

Componentes/páginas relevantes acrescentados fora da árvore de `src/lib/` acima:
- `src/app/admin/(dashboard)/seguranca/page.tsx` — configuração de 2FA do admin (obrigatória).
- `src/app/admin/(dashboard)/relatorios/ReportDataTable.tsx` — tabela com TanStack Table (ordenação/paginação/filtro).
- `src/components/account/PushNotificationsPanel.tsx` — opt-in de notificações push (perfil investidor/tomador).
- `src/app/api/mock-download/route.ts` — serve documentos do storage mock local em dev sem R2.

---

## 4. Modelo de Dados (Prisma / `prisma/schema.prisma`)

Banco SQLite, gerador de cliente customizado (`output = "../src/generated/prisma"`). Todos os IDs são `cuid()`.

### `User` (tabela `users`)
Serve **os três papéis** do sistema via campo `role` (`"ADMIN" | "INVESTOR" | "PROJECT_OWNER"`, default `"INVESTOR"`).
Campos principais: `name, email(único), password(hash bcrypt), role, personType("PF"|"PJ"), cpfCnpj(único, opcional), phone, rg, address, cep, street, addressNumber, complement, neighborhood, city, state, tradeName, stateRegistration, profession, bankName, bankAgency, bankAccount, pixKey, bankReferences, commercialRefs, avatarUrl, approved(bool), companyName, suitabilityResult, suitabilityFilledAt, isQualifiedInvestor(bool), failedLoginAttempts, lockedUntil`.
Preferências (estilo "central de privacidade" bancária): `hideBalances, notifyOpportunities, notifyTransactions, notifyDocuments, deletionRequestedAt`.
Relações: `kycDocuments[], investments[], documents[], assignedLeads[] ("AssignedLeads"), salesOrders[] ("SellerOrders"), withdrawals[], notifications[], ownedProjects[] ("ProjectOwner"), simulationsAsInvestor[] ("SimulationInvestor"), simulationsAsOwner[] ("SimulationOwner"), sessions[], paymentRequests[], accessInviteTokens[], postedTimelineEvents[] ("TimelineEventAuthor")`.

### `Session` (`sessions`)
`userId, jti(único), userAgent?, createdAt, revokedAt?`. Permite revogação individual ("encerrar sessão") sem invalidar o segredo JWT global.

### `KycDocument` (`kyc_documents`)
`userId, docType, frontPath(base64), backPath?(base64), status("PENDING"|"APPROVED"|"REJECTED"), reviewNote?`.

### `FundingProject` (`funding_projects`)
A "campanha" de captação. `name, description?, productCategory, maxCycles(default 1), profitSplitPct(default 0.5), payoutRule("AT_SETTLEMENT"|"REINVEST"), status("ACTIVE" etc.), riskNotes?, ownerId?→User("ProjectOwner"), ownerApproved(bool, default false), riskLevel("BAIXO"|"MEDIO"|"ALTO", default "MEDIO"), ownerRating("A"-"E", default "C")`. `riskLevel` alimenta o bloqueio de suitability em `createInvestment`; ambos os campos são definidos pelo admin em `/admin/projetos/[id]` (`RiskRatingPanel`) e exibidos ao investidor nas oportunidades.
Relações: `operations[], documents[], simulations[]`.
**Regra central**: `ownerApproved` é escopado **por projeto**, não por usuário — um tomador aprovado em um projeto precisa de nova aprovação em outro.

### `FundingOperation` (`funding_operations`)
A operação prática de captação dentro de um projeto. `operationCode(único), projectId, totalAmount, fundedAmount(default 0), minInvestment(default 1000), modality("PROFIT_SHARE"|"FIXED"), fixedRateMonthly?, expectedMonths(default 6), status("DRAFT"|"OPEN"|"FUNDING"|"IN_PROGRESS"|"SOLD"|"SETTLED"), openDate?, closeDate?`.
Relações: `investments[], importCosts[], cycles[], importLots[], documents[]`.

### `ImportCostEntry` (`import_cost_entries`)
Snapshot de custo de nacionalização de uma operação — pode existir em par (`isActual: false` = estimado, `true` = realizado) por operação. Campos: `fobValue, freight, insurance, quantity, exchangeRate, iiRate(0.18), pisRate(0.021), cofinsRate(0.0965), icmsRate(0.18), icmsFactor(0.82), salesTaxRate(0.08), opExRate(0.15), siscomexFixed(154.23), customsOpCost(0), sellingPrice?, isActual(bool)`.

### `Investment` (`investments`)
Aporte de um investidor numa operação. `userId, operationId, amount, status("PENDING"|"CONFIRMED"|"CANCELLED"|"SETTLED"|"OVERDUE"), grossReturn?, irAmount?, netReturn?, contractUrl?(guarda o id do Document), contractSignedAt?, contractHash?(SHA-256 do PDF assinado), contractSignIp?, contractSignAgent?, withdrawalDeadline?(prazo D+5 de desistência CVM 88), pixTxid?(txid do BR Code gerado em `createInvestment`, para conciliação manual no extrato bancário — Fase 4.2), autoReinvest(bool, default false), notifyTransit(bool, default true), autoRedeem(bool, default false)` — os 3 últimos alimentam `InvestmentSettings.tsx`/`updateInvestmentSettings`.

### `OperationCycle` (`operation_cycles`)
Um "lote rotativo" de compra-venda dentro de uma operação. `operationId, cycleNumber, quantity(default 0), grossRevenue(default 0), totalCost(default 0), investorShare(default 0), companyShare(default 0), carryover(default 0), status("PENDING"|"IN_PROGRESS"|"COMPLETED")`. Relação: `sales: CycleSale[]`. Ciclo `COMPLETED` é **imutável** (não pode receber novas vendas nem ser reaberto).

### `CycleSale` (`cycle_sales`)
Venda individual dentro de um ciclo. `cycleId, buyerName, quantity, unitPrice, totalValue, saleDate, customerId?→Customer, lotId?→ImportLot`.

### `SystemConfig` (`system_configs`)
Configuração global do sistema — **versionada, nunca atualizada in-place** (cada save cria uma nova linha; o registro vigente é sempre `findFirst orderBy createdAt desc`). Blocos:
- **Fiscal/tributário**: `iiRate, pisRate, cofinsRate, icmsRate, salesTaxRate, opExRate, siscomexFixed`.
- **Regulatório (CVM)**: `cvmLimit(default 20000)` — teto anual de aporte para investidor de varejo (investidor qualificado é isento).
- **Empresa/identidade**: `companyName, companyCnpj?, supportEmail?, supportPhone?`.
- **Segurança**: `sessionDurationDays(7), maxLoginAttempts(5), lockoutMinutes(15), passwordMinLength(6)`.
- **Manutenção**: `maintenanceMode(bool), maintenanceMessage?` — bloqueia login de portal (INVESTOR/PROJECT_OWNER); login ADMIN nunca é bloqueado.
- **Notificações proativas**: `notifyAdminsOnNewWithdrawal, notifyAdminsOnPendingInvestment`.
- **Categorias de documento configuráveis** (JSON stringificado): `investorDocCategories, ownerDocCategories`.
- **Auditoria da própria config**: `updatedByName, updatedByEmail`.

### `AuditLog` (`audit_logs`)
`actorId?, actorName, actorEmail, action, entityType, entityId?, details?(JSON string)`. Gravado seletivamente (ver seção 12) via `logAudit()` (`src/lib/audit.ts`).

### `Supplier` (`suppliers`)
Fornecedores de mercadoria. `name, country, contactName?, contactEmail?, contactPhone?, bankDetails?, rating(1-5, default 5), notes?`. Relação: `importLots[]`.

### `ImportLot` (`import_lots`)
Lote físico de importação — a unidade real de mercadoria em trânsito. `batchCode(único), operationId, supplierId?, countryOrigin?, purchaseDate?, expectedShipmentDate?, expectedArrivalDate?, currency(default "USD"), exchangeRate(default 5.0), contractedRate?(câmbio efetivamente fechado, editável em `/admin/importacao/lotes` — comparado com `exchangeRate` estimado ali e na média por operação em "Performance por Operação"), fobValue, freight, insurance, customsTaxes, customsFees, totalCostNationalized, quantityItems, status(máquina de estados — ver `import-lot-status.ts`), expectedMarginPct?, realizedMarginPct?, notes?`.
Relações: `documents[], cycleSales[]`. Estado inicial sempre `PEDIDO_FEITO`; avanço só permite **um passo por vez**, sem pular nem retroceder.

### `Customer` (`customers`)
Cliente final de venda (B2B/B2C), do módulo CRM. `type(default "B2B"), name, cpfCnpj?(único), email?, phone?, state?, city?, address?, cep?, category?, source?, notes?, fantasyName?, stateRegistration?, responsibleName?`. Relações: `salesOrders[], cycleSales[], documents[]`.

### `SalesOrder` (`sales_orders`)
Pedido de venda. `orderNumber(único), customerId, sellerId?→User("SellerOrders"), products(texto/JSON), totalValue, status("RASCUNHO"|"PAGO"|"PENDENTE"|"CANCELADO"), paymentMethod?, notes?`.

### `Document` (`documents`)
Tabela genérica de documentos, reaproveitada por praticamente todas as entidades (polimorfismo via múltiplas FKs opcionais). `name, type(default "PDF"), category(default "Legal"), size?, base64Data, projectId?, operationId?, userId?, customerId?, lotId?, realizedValue?, realizedDate?`.

### `Lead` (`leads`)
Lead comercial do funil de CRM. `name, email?, phone?, status("NOVO"|"CONTATO"|"QUALIFICADO"|"PROPOSTA"|"NEGOCIACAO"|"FECHADO"|"PERDIDO"|"CONVERTIDO"), priority("URGENTE"|"ALTA"|"MEDIA"|"BAIXA"), value?, source?, interests?, taxId?, state?, customerType?, notes?, isArchived(bool), assignedToId?→User("AssignedLeads")`. Relações: `logs: LeadLog[], simulations[]`.

### `LeadLog` (`lead_logs`)
Histórico de ações sobre um lead. `leadId, action, userName?`.

### `FinancialDistributionRule` (`financial_distribution_rules`)
Regra de distribuição financeira ativa (padrão análogo ao versionamento do `SystemConfig`, mas com flag `isActive` em vez de "sempre a mais recente"). `name(default "Padrão"), reinvestmentPct, investorPct(default 50), companyPct(default 50), reservePct, operationalCost(default 15), salesCommission, isActive(bool, default true)`.

### `WithdrawalRequest` (`withdrawal_requests`)
Solicitação de saque via PIX. `userId, amount, pixKey, status("PENDING"|"APPROVED"|"REJECTED"|"PAID"), notes?`.

### `Notification` (`notifications`)
`userId, title, message, type("INFO"|"CAPTACAO"|"LOGISTICA"|"PAGAMENTO"), read(bool)`.

### `Simulation` (`simulations`)
Registro de uma simulação de viabilidade, ponto de entrada de todo novo negócio. `name, leadId?→Lead, inputsJson(SimulatorInputs serializado), resultsJson(BatchProjection[] serializado), description?, riskNotes?, expectedMonths?, minInvestment?, status("ENVIADA"|"ACEITA"|"RECUSADA")` (status agregado), `projectId?→FundingProject`.
**Suporta os dois lados do negócio simultaneamente**: `investorId?→User("SimulationInvestor")` + `investorStatus?("ENVIADA"|"ACEITA"|"RECUSADA")` e `ownerId?→User("SimulationOwner")` + `ownerStatus?`. A mesma proposta pode ser enviada ao investidor **e** ao tomador ao mesmo tempo; cada lado decide independentemente sobre seu próprio campo de status; `status` agregado só vira `"ACEITA"` (e cria o projeto) quando **todos** os lados presentes aceitaram, e vira `"RECUSADA"` se qualquer lado presente recusar — enquanto isso permanece `"ENVIADA"` aguardando o outro lado.

### `PaymentRequest` (`payment_requests`)
Cobrança pontual dentro de uma operação, além do aporte inicial (ex.: reforço de capital, custo extra de nacionalização). `operationId→FundingOperation, requestedForId→User (quem deve pagar), title, amount, dueDate?, status("PENDING"|"PROOF_SUBMITTED"|"CONFIRMED"|"REJECTED"|"CANCELLED"), proofDocumentId?→Document, notes?`. O pagador vê a cobrança com QR/copia-e-cola PIX (gerado sob demanda via `generatePixStatic`) e anexa o comprovante (`Document` categoria "Comprovante"); o admin confirma ou recusa o comprovante.

### `ProjectTimelineEvent` (`project_timeline_events`)
Feed único de acompanhamento por `FundingProject`, visível para o(s) investidor(es) com aporte ativo/liquidado e o tomador vinculado. `projectId→FundingProject, type("SIMULATION_ACCEPTED"|"PAYMENT_REQUESTED"|"PAYMENT_PROOF_SENT"|"PAYMENT_CONFIRMED"|"LOT_STATUS_CHANGED"|"ADMIN_UPDATE"|"DOCUMENT_ADDED"), title, message?, documentId?→Document, createdByUserId?→User` (nulo = evento gerado pelo sistema). Populado automaticamente pelo aceite de simulação, cobranças/comprovantes e mudanças de status de `ImportLot`; o admin também pode postar atualizações livres (`postAdminUpdate`).

### `AccessInviteToken` (`access_invite_tokens`)
Token de convite de acesso com expiração (7 dias), usado no cadastro inline de investidor/tomador feito direto no simulador: `userId→User, token(único), expiresAt, usedAt?`. Ao ser cadastrado inline, o usuário recebe um e-mail com link `/definir-senha?token=...` em vez de uma senha temporária em texto puro — mais seguro que o padrão legado de `convertLeadToInvestor`.

### Diagrama de relações essenciais
```
User (1) ──< Investment >── (1) FundingOperation ── (N) >── FundingProject ── (1)>── User (ownerId, "dono do projeto")
FundingOperation (1) ──< OperationCycle ──< CycleSale >── Customer
FundingOperation (1) ──< ImportLot ──< CycleSale (lotId)
FundingProject/Operation/User/Customer/ImportLot (1) ──< Document (polimórfico)
Lead ──< LeadLog ; Lead (1) ──< Simulation ; Simulation >── User (investorId) ; Simulation >── User (ownerId) ; Simulation ──> FundingProject (quando ambos os lados presentes aceitam)
User (1) ──< Session, WithdrawalRequest, Notification, KycDocument, AccessInviteToken
FundingProject (1) ──< ProjectTimelineEvent >── Document (opcional) ; FundingOperation (1) ──< PaymentRequest >── User (requestedForId)
```

---

## 5. Perfis de Usuário, Autenticação e Autorização

### Papéis
1. **ADMIN** — operador interno, acesso total, sem RBAC granular (é tudo-ou-nada dentro do papel).
2. **INVESTOR** — investe em operações, acompanha portfólio, saca rendimentos.
3. **PROJECT_OWNER** ("dono de projeto"/tomador) — **não é uma entidade separada**, é um `User` com `role=PROJECT_OWNER` vinculado a um ou mais `FundingProject` via `FundingProject.ownerId`. Acompanha o andamento do próprio projeto e recebe sua fatia (`companyShare`) dos ciclos.

### Fluxo de autenticação (`src/lib/auth.ts`)
- Login gera um JWT (`jsonwebtoken`) contendo `{id, email, name, role, approved, jti}`, assinado com `JWT_SECRET`, armazenado em cookie `httpOnly` `aptrade-token` (`secure` em produção, `sameSite: lax`).
- Cada login cria uma linha em `Session` (campo `jti`) — permite revogação individual (`revokeSession`) ou em massa (`revokeOtherSessions`) sem invalidar o segredo global.
- `getSession()` valida o JWT **e** confirma que a sessão (`jti`) ainda não foi revogada no banco.
- **Lockout de força bruta**: `authenticateUser()` incrementa `failedLoginAttempts`; ao atingir `SystemConfig.maxLoginAttempts` (default 5), seta `lockedUntil` por `lockoutMinutes` (default 15). Reseta ao logar com sucesso. Admin pode desbloquear manualmente (`unlockInvestorAccount`/`unlockProjectOwnerAccount`).
- **Modo manutenção**: login de portal (`loginPortalUser`) é bloqueado se `SystemConfig.maintenanceMode` estiver ativo; `loginAdmin` nunca é bloqueado (permite desativar a manutenção).
- **Login unificado de portal**: `loginPortalUser` aceita `INVESTOR`/`PROJECT_OWNER` e redireciona por role (`/investidor` ou `/dono-projeto`); `loginAdmin` é uma função separada restrita a `ADMIN`, redirecionando para `/admin`.
- **Logout**: duas vias equivalentes — server action `logout()` e `POST /api/logout` (route handler) — ambas chamam `clearSession()` (revoga a `Session` pelo `jti` e apaga o cookie).

### Proteção de rotas (duas camadas)
1. **`src/proxy.ts`** (middleware, matcher `/investidor/:path*`, `/admin/:path*`): checagem grosseira — só verifica se o cookie existe, redireciona para o login correto se não.
2. **`layout.tsx` de cada área** (Server Component): chama `getSession()` e compara `session.role` com o papel exigido; sem sessão válida ou role incompatível → `redirect()`. Esta é a checagem que efetivamente impõe RBAC por papel.
3. Cada server action, individualmente, também repete a checagem de `role` — não há um middleware/HOF central de autorização (ver seção 12, "padrões e gaps").

---

## 6. Área Administrativa (`/admin`) — Mapa Completo

Toda a área `/admin/(dashboard)/*` exige `role === "ADMIN"` (checado no `layout.tsx`).

### `/admin/login`
Tela de login isolada (fora do layout autenticado). Botão de autopreenchimento com credenciais fixas de demonstração (`admin@aptrade.com.br`/`admin123` — exposto no client mesmo em produção).

### `/admin` — Dashboard
`getDashboardStats`, `getRecentProjects`, `getPendingInvestments`, `getAllWithdrawals` em paralelo. 4 `StatCard` (Investidores, Projetos, Capital Captado, Faturamento Total), banners de alerta condicionais (aportes/saques pendentes), `AdminCharts` e `RevenueBarChart` (Recharts: faturamento x captado por operação), tabela de operações em andamento com barra de progresso, lista de projetos recentes. Botão de atalho "Calcular Simulação" → `/admin/simulador`.

### `/admin/aportes` — Fila de confirmação de investimentos
Lista `Investment` `PENDING`. Ações: **Confirmar** (`confirmInvestment`) / **Cancelar** (`cancelInvestment`, reverte `fundedAmount`) / **Upload de contrato** (`uploadContractForInvestor`, PDF ≤10MB em base64).

### `/admin/configuracoes` — Parâmetros globais do sistema (9 abas)
Busca textual entre abas + indicador visual se manutenção ativa. Abas: **Geral** (`GeneralSettingsForm` — nome/CNPJ/contato da empresa), **Fiscal** (`ConfigRulesForm` — alíquotas II/PIS/COFINS/ICMS/vendas/opex/siscomex, aviso de que só afeta *novos* registros), **Regulatório** (`RegulatorySettingsForm` — `cvmLimit`), **Segurança** (`SecuritySettingsForm` — duração de sessão, tentativas máx., minutos de bloqueio, tamanho mínimo de senha — **e também `TwoFactorPanel`**, gerenciando o 2FA pessoal do admin logado nesta mesma aba, além da tela dedicada `/admin/seguranca`), **Notificações** (`NotificationSettingsForm` — toggles de alerta a admins), **Documentos** (`DocumentSettingsForm` — categorias configuráveis de documento por perfil), **Manutenção** (`MaintenanceSettingsForm`), **Auditoria** (`AuditLogTable` — somente leitura, export CSV client-side), **Histórico** (`ConfigHistoryTable` — versões anteriores do `SystemConfig`), **Zona de Risco** (`DangerZoneForm` — `resetSystemConfigToDefaults`, exige digitar frase de confirmação).

### `/admin/crm/clientes` e `/admin/crm/funil`
CRUD de `Customer` (paginado, busca, filtro por tipo — **só criar/excluir**: `updateCustomer` existe em `actions-crm.ts` mas `ClientesClient.tsx` não tem UI de edição de cliente já cadastrado) e gestão de `Lead` (kanban/tabela por status, prioridade, arquivamento, **conversão de lead em investidor** via `createUserWithInvite` — mesmo mecanismo de convite por link usado no cadastro inline do simulador — em vez do antigo padrão de senha temporária em texto puro).

### `/admin/financeiro`
Dashboard financeiro: `StatCard`s (Custódia, Distribuído, Reinvestimento, Impostos, Capital em Giro), `CashFlowBar`, `RevenueChart` (mensal), `DistributionRulesForm` (edita `FinancialDistributionRule`), `TransactionsTable` (feed unificado Investment+CycleSale, paginado).

### `/admin/fornecedores`
CRUD de `Supplier` com edição inline, rating por estrelas, contagem de lotes vinculados, bloqueio de exclusão se houver lotes dependentes.

### `/admin/importacao/lotes`
Pipeline visual de `ImportLot` por status (`getNextStatus`), criação de lote com cálculo automático de custo de nacionalização de referência, avanço estrito de um passo por vez, bloqueio de exclusão se houver documentos vinculados. Coluna "Câmbio Est./Contrat." com edição inline de `contractedRate` (`updateLotContractedRate`), comparando com `exchangeRate` estimado. `addLotDocument`/`deleteLotDocument` existem em `actions-import-lots.ts` mas não têm nenhuma UI que os chame em lugar nenhum do sistema (ação órfã).

### `/admin/investidores`
Lista paginada + `/novo` (criação com lookup automático de CEP/CNPJ) + `/[id]` (detalhe em abas: Dados Pessoais, Dados Bancários + reset de senha, Projetos com `CargoPipeline` e ciclos, Documentos) + `/[id]/kyc` (aprovação/rejeição de documentos KYC — `approveKyc`/`rejectKyc`). Ações de lista: desbloquear conta, excluir (bloqueado se houver investimentos).

### `/admin/operacoes`
Card por operação: `OperationActions` (máquina de estados `DRAFT→OPEN→FUNDING→IN_PROGRESS→SOLD→SETTLED`), `ImportCostForm` (custos estimado/realizado com validação Zod), `CycleManager` (registro de vendas por ciclo, fechamento de ciclo — irreversível pela UI), `PaymentRequestsPanel` (painel colapsável "Cobranças": cria cobrança pontual para o investidor ou o tomador da operação, lista cobranças com status, permite baixar o comprovante enviado e confirmar/recusar).

### `/admin/projetos`
Criação de `FundingProject` (`ProjectForm`, com nível de risco e rating do tomador já no cadastro) + `/[id]` com `RiskRatingPanel` (edita `riskLevel`/`ownerRating` de um projeto já existente — `updateProjectRiskRating`), lista de operações, `OwnerOnboardingPanel` (cria conta de tomador vinculada ao projeto, libera acesso — aprovação por projeto, upload de documentos societários) e `ProjectTimeline` (linha do tempo do projeto com campo para o admin postar atualizações livres — `postAdminUpdate` — notificando tomador e investidores ativos). Não há mais nenhuma tela para criar uma `FundingOperation` manualmente dentro de um projeto (`createOperation` existe em `actions.ts` mas está órfã) — hoje a única via de criação de operação é o aceite de simulação (fluxo 9-A).

### `/admin/relatorios`
7 relatórios sob demanda (`actions-reports.ts`): Estoque, Financeiro, Rastreabilidade de Lotes, Performance de Operação, Projeção de Reinvestimento, Histórico de Transações, Inadimplentes. Tabela dinâmica genérica + export CSV client-side, sem paginação/filtro de data.

### `/admin/saques`
Fila de `WithdrawalRequest`. Máquina de estados `PENDING→APPROVED→PAID` ou `PENDING→REJECTED`.

### `/admin/simulador` — Módulo mais complexo do sistema
Motor `projectFutureBatches` (client-side, `calculations.ts`). 3 blocos de input (produto/custos, capital do projeto — investidor+tomador somados, venda/escala). Botão de câmbio automático (API externa). Simula N lotes futuros reinvestindo capital+lucro. Salva (`saveSimulation`) vinculando a um `Lead` **e/ou** a um investidor e um tomador simultaneamente — cada destinatário pode ser selecionado entre os já cadastrados **ou** cadastrado na hora (`RecipientPicker`, toggle "Selecionar"/"Cadastrar novo"): um cadastro inline dispara `createUserWithInvite` (`actions-invite.ts`), que cria o `User` (não aprovado) e envia por e-mail um link `/definir-senha?token=...` de ativação de acesso. Lista de simulações registradas mostra o status de cada lado (`investorStatus`/`ownerStatus`) e permite ao admin forçar aceite/recusa (`updateSimulationStatus`) — **o projeto só é criado quando todos os lados presentes aceitaram**. Impressão/PDF via `window.print()`.

### `/admin/tomadores`
Espelho de `/admin/investidores` mas para `PROJECT_OWNER`: lista + `/novo` (criação direta, com opção de aprovar de imediato) + `/[id]` (detalhe com checkbox de aprovação editável diretamente, dados de projetos/operações vinculados, documentos).

### `/admin/usuarios` — Ficha 360° unificada
Área que reúne investidores, tomadores e admins numa única listagem (`getUsersAdmin`, filtro por papel via `FilterBar`) e numa única ficha de detalhe (`getUserProfile360`) por trás de `/[id]`. A ficha tem 6 abas (`UserProfileClient.tsx`): **Visão Geral** (stats + últimos eventos), **Dados** (pessoal/empresa/endereço/bancário, somente leitura — botão "Editar Cadastro" leva à tela específica em `/admin/investidores/[id]` ou `/admin/tomadores/[id]`), **Projetos & Simulações** (operações vinculadas com `CargoPipeline`, e as propostas de `Simulation` em que a pessoa aparece como investidor ou tomador), **Documentos & KYC** (documentos gerais + link para a revisão de KYC do investidor), **Financeiro** (aportes/saques do investidor ou faturamento do tomador, e **cobranças/`PaymentRequest`** de qualquer papel), e **Atividade & Segurança** — a aba nova que não existia em nenhum lugar do sistema: sessões de login com botão de revogação (`adminRevokeUserSession`), status de 2FA com reset (`resetUserTotpAdmin`, reaproveitado de `actions-2fa.ts`), tentativas de login/bloqueio, notificações e uma **auditoria cruzada** (`AuditLog` filtrado por `actorId` da pessoa OU `entityId` de qualquer aporte/cobrança/documento de KYC dela). As ações de gestão (bloquear/desbloquear, resetar senha, excluir) não são reimplementadas — a ficha chama a action já existente de `actions-investors.ts`/`actions-project-owner.ts` conforme o papel do usuário.

### `/admin/vendas`
CRUD de `SalesOrder` com filtro por status — **só criar/excluir/cancelar**: `updateSalesOrder` existe em `actions-sales.ts` mas `VendasClient.tsx` não tem UI de edição de pedido já criado; exclusão só permitida se `RASCUNHO`/`CANCELADO`; cancelamento sempre disponível exceto se já cancelado.

---

## 7. Portal do Investidor (`/investidor`) — Mapa Completo

Exige `role === "INVESTOR"`.

- **Dashboard (`/investidor`)**: patrimônio total, rendimento acumulado (filtrável por período/intervalo — `DashboardFilter`), saldo disponível para saque, ROI médio, diversificação por categoria (`PortfolioDonutChart`), Track & Trace de 5 etapas (Planejamento/Captação/Trânsito&Aduana/Vendas/Finalizado), previsões de encerramento, timeline de lotes recentes, vendas recentes. Banner se KYC pendente.
- **Documentos**: KYC (`uploadMyKycDocument`) + documentos gerais (`uploadMyDocument`/`deleteMyDocument`), badges Aprovado/Rejeitado/Em análise.
- **Extrato**: extrato cronológico de investimentos com saldo acumulado (`StatementContainer` — desmembra em lançamentos de aporte/rendimento, filtros client-side, export via impressão).
- **Notificações**: lista + marcar lida/todas lidas (compartilhado com portal do tomador).
- **Oportunidades**: lista de operações `OPEN`/`FUNDING` com limite CVM disponível calculado e badges de `riskLevel`/`ownerRating` do projeto (Fase 6.3/6.4); `/[id]` + `InvestForm` → `createInvestment` (validações: aprovado, operação aberta, valor mínimo, capacidade restante, limite CVM anual, suitability compatível com o `riskLevel`).
- **Perfil**: 5 abas (Cadastro com lookup CEP/CNPJ, Limites CVM, Notificações, Segurança — `PasswordForm`/`SessionsPanel`, Privacidade — `PrivacyPanel`). Quiz de suitability (4 perguntas → Conservador/Moderado/Arrojado). Toggle de investidor qualificado (remove teto CVM). Geração de "Informe de Rendimentos IRPF" via impressão — **atenção**: o valor de rendimento usado não vem de `netReturn`/`irAmount` reais do investidor, é uma estimativa (`investedThisYear * 0.142`, ou `R$ 2.840,00` fixo se não houve aporte no ano); tratar como rascunho, não como documento fiscal confiável. Botão "Enviar Comprovante" (aba Limites CVM, para comprovar investidor qualificado) na verdade só abre um `mailto:` genérico — não faz upload de nenhum documento, apesar do rótulo sugerir isso.
- **Portfólio**: agrupamento por projeto; `/[id]` com `PaymentRequestsList` (cobranças pontuais pendentes — PIX sob demanda + upload de comprovante), `ProjectTimeline` (linha do tempo somente-leitura do projeto), timeline de ciclos, comparação previsto vs. realizado dos custos de nacionalização, `CargoPipeline`, e **`ContractSign`** (fluxo completo: aguardando contrato → baixar/assinar externamente → upload assinado → `signContract`, seta `contractSignedAt`). `InvestmentSettings` (toggles `autoReinvest`/`notifyTransit`/`autoRedeem`) persiste de fato no banco, mas **nenhum outro ponto do sistema lê esses campos** — são preferências gravadas sem efeito funcional (nem `closeCycle`/`recomputeCycle` nem nenhuma rotina os consultam).
- **Saques**: saldo disponível calculado (`retornos - sacado - pendente`), `createWithdrawalRequest` (exige PIX cadastrada).
- **Simulador**: visualização das propostas enviadas pelo admin (`SimulationProposals`) — aceite/recusa aplicado apenas ao próprio lado (`investorStatus`); se a proposta também envolver um tomador, mostra aviso "aguardando aceite do tomador" enquanto o outro lado não decide.

---

## 8. Portal do Dono de Projeto / Tomador (`/dono-projeto`) — Mapa Completo

Exige `role === "PROJECT_OWNER"`. Estrutura análoga ao portal do investidor, mas com semântica invertida (o tomador recebe `companyShare`, não `investorShare`).

- **Dashboard**: se **sem projeto vinculado**, mostra checklist de onboarding (6 itens: dados da empresa, endereço, telefone, documentos enviados, aprovação do admin, projeto vinculado). Se houver projeto(s), mostra faturamento total, fatia recebida, operações ativas, timeline de lotes.
- **Documentos**: `uploadMyCompanyDocument`/`deleteMyCompanyDocument`, categorias vindas de `SystemConfig.ownerDocCategories`. **Inconsistência visual**: reaproveita `src/components/DocumentUpload.tsx` (componente de tema claro feito originalmente para as telas administrativas) dentro do shell escuro do portal do tomador — é a única tela do portal que destoa do tema; o portal do investidor tem componente próprio (`investidor/documentos/DocumentosClient.tsx`) já no tema correto.
- **Extrato**: por ciclo (não por investimento) — `grossRevenue`/`companyShare`/status de cada `OperationCycle` de todas as operações do tomador. **Não existe fluxo de saque/repasse para o tomador** (equivalente a `/investidor/saques`): `createWithdrawalRequest` é exclusivo de `INVESTOR`; como o tomador efetivamente recebe o `companyShare` acumulado não está implementado na plataforma nem documentado como decisão de produto (presumivelmente processo manual externo).
- **Notificações**: idêntico ao investidor.
- **Perfil**: dados de empresa, CNPJ com lookup, endereço com lookup de CEP; reaproveita `PasswordForm`/`SessionsPanel`/`NotificationPrefsPanel` (labels customizados: "Andamento do Projeto", "Cadastro e Documentos") /`PrivacyPanel`.
- **Projetos**: `PropostasList` (simulações enviadas ao tomador, aceite/recusa aplicado ao próprio lado via `ownerStatus`, impressão de PDF) + grid de projetos já vinculados. `/[id]` na verdade recebe um **`operationId`** (não `projectId`) e valida `project.ownerId === session.id` antes de exibir (proteção contra acesso cruzado entre tomadores); também monta `PaymentRequestsList` (cobranças pontuais do tomador nesta operação), `ProjectTimeline` (linha do tempo somente-leitura) e uma seção "Documentos e Invoices da Operação" que lê `Document` direto por `operationId` — **bug**: o link de download só renderiza se `doc.base64Data` estiver preenchido, mas desde a migração para R2 todo upload novo grava em `storageKey` e deixa `base64Data` nulo, então documentos anexados hoje ficam listados porém sem botão de download (diferente de todos os outros pontos de download do sistema, que já tratam `storageKey`/presigned URL corretamente).
- **Simulador**: usa `PropostasList` (o mesmo componente da aba "Projetos", que lê `ownerStatus`) — não `SimulationProposals` do investidor, que lê `investorStatus` e mostraria o status do lado errado para o tomador.

---

## 9. Fluxos de Negócio Ponta-a-Ponta

### A. Simulação → Projeto (ponto de entrada do negócio)
1. Admin roda `projectFutureBatches` no simulador (client-side, `calculations.ts`), ajustando FOB/frete/seguro/impostos/câmbio/capital/venda/split.
2. No bloco "Destinatários da Proposta", o admin escolhe um investidor e/ou um tomador — cada um **selecionado entre os já cadastrados ou cadastrado na hora** (`RecipientPicker`). Um cadastro inline chama `createUserWithInvite` (`actions-invite.ts`): cria o `User` (role correta, `approved: false`) e envia um e-mail com link `/definir-senha?token=...` (token `AccessInviteToken`, expira em 7 dias) para a pessoa definir a própria senha e ser logada automaticamente.
3. `saveSimulation` grava `Simulation` (JSON de inputs/resultados) vinculada a um `Lead` **e/ou** a um investidor (`investorId`/`investorStatus`) **e** a um tomador (`ownerId`/`ownerStatus`) — a mesma proposta pode ir para os dois lados ao mesmo tempo.
4. Cada destinatário vê a proposta em `/investidor/simulador` ou `/dono-projeto/simulador` (`SimulationProposals`/`PropostasList`) e decide via `updateSimulationStatus`, que atualiza **apenas o campo do seu próprio lado**:
   - Qualquer lado recusando → status agregado vira `RECUSADA` imediatamente.
   - Um lado aceitando enquanto o outro (se presente) ainda não decidiu → status agregado continua `ENVIADA`, e a UI do lado que já aceitou mostra "aguardando aceite do outro lado" (o toast de sucesso também reflete isso, em vez de anunciar a criação do projeto antes da hora).
   - **Aceita** (todos os lados presentes aceitaram, dentro de `prisma.$transaction`): cria `FundingProject` (`ownerApproved: false`, `ownerId` setado se houver tomador) + `FundingOperation` (`status: DRAFT`) + se houver investidor com valor simulado > 0, cria automaticamente um `Investment` `PENDING` (mesmo funil de aportes manuais, sem passo extra de confirmação pelo investidor) + cria o primeiro `ProjectTimelineEvent` (`SIMULATION_ACCEPTED`), iniciando a linha do tempo do projeto (ver fluxo G).
   - **Simulação vinculada só a um Lead** (sem investidor nem tomador ainda): não há "lado" para aguardar, então a decisão do admin é direta — aceitar já resolve para `ACEITA` (cria o projeto sem dono/investimento) e recusar já resolve para `RECUSADA`.

### B. Investimento (oportunidade → assinatura de contrato)
`oportunidades` (checa limite CVM, exibe risco do projeto e rating do tomador) → `InvestForm` → `createInvestment` (`PENDING`, incrementa `fundedAmount`, notifica admins) → admin confirma (`confirmInvestment` → `CONFIRMED`) → admin sobe contrato (`uploadContractForInvestor`) → investidor acessa `portfolio/[id]` → `ContractSign` recalcula o hash SHA-256 do próprio contrato já disponibilizado pelo admin (sem baixar/assinar fora/reenviar) e exige a senha do investidor como segundo fator → `signContract` grava `Document` + `contractSignedAt` + `contractHash`/IP/user-agent. **Assinatura eletrônica Nível 1** (MP 2.200-2/2001, válida entre as partes) — não tem o valor probatório de uma assinatura ICP-Brasil; upgrade para Nível 2 (self-host DocuSeal/Documenso) é item pago futuro, ver `PLANO_IMPLEMENTACAO_GRATUITO.md` seção 5.3.

### C. Onboarding do Tomador
Admin cria conta a partir de um projeto sem dono (`createProjectOwnerAccount`, bloqueia se já houver dono) **ou** diretamente (`createProjectOwnerDirect`, sem projeto ainda) → tomador sobe documentos societários → admin libera acesso **por projeto** (`approveProjectOwnerAccess`, seta `User.approved` e `FundingProject.ownerApproved`).

### D. Operação logística e financeira (lote → venda → ciclo)
`createImportLot` (calcula custo de nacionalização de referência, status inicial `PEDIDO_FEITO`) → `updateLotStatus` avança um passo por vez (notifica investidores da operação) → `registerCycleSale` (cria/atualiza `OperationCycle` `PENDING`, recalcula margem do lote e agregados do ciclo via `recomputeCycle`/`recomputeLotMargin`) → `closeCycle` (`COMPLETED`, imutável, grava `AuditLog`).

### E. Saque
`saques` calcula saldo (`netReturn` acumulado − pago/aprovado − pendente) → `createWithdrawalRequest` (exige PIX) → `approveWithdrawal` → `markWithdrawalPaid` (ou `rejectWithdrawal`), cada etapa notifica o investidor e grava `AuditLog`.

### F. KYC
Investidor sobe documento (`uploadMyKycDocument`, `PENDING`) → admin aprova (`approveKyc`, também seta `User.approved=true`, liberando aportes) ou rejeita (`rejectKyc`, exige motivo).

### G. Acompanhamento pós-aceite: linha do tempo e cobranças
1. A partir do aceite da simulação, investidor(es) confirmados/liquidados e o tomador do projeto compartilham uma **linha do tempo única** (`ProjectTimelineEvent`, por `FundingProject`), visível em `/admin/projetos/[id]`, `/investidor/portfolio/[id]` e `/dono-projeto/projetos/[id]` (componente `ProjectTimeline`).
2. Eventos gerados automaticamente: aceite da simulação, cobrança criada, comprovante enviado, pagamento confirmado, e mudança de status de qualquer `ImportLot` da operação (`updateLotStatus` — que agora também notifica o tomador do projeto, não só os investidores). O admin também pode postar atualizações livres (`postAdminUpdate`), com notificação automática para todos os envolvidos.
3. Para cobrar valores fora do aporte inicial (reforço de capital, custo extra etc.), o admin cria uma `PaymentRequest` (`createPaymentRequest`, painel "Cobranças" em `/admin/operacoes`) direcionada a um investidor ou ao tomador da operação. O destinatário vê a cobrança em `PaymentRequestsList` (portfólio/projeto), gera o PIX sob demanda (`getPaymentPix`) e anexa o comprovante (`submitPaymentProof`, vira `Document` categoria "Comprovante"). O admin confirma (`confirmPaymentReceived`) ou recusa (`rejectPayment`) o comprovante — cada etapa gera um evento na linha do tempo e notifica o outro lado.

---

## 10. Motor de Cálculo Fiscal/Financeiro (`src/lib/calculations.ts`)

Módulo central e mais testado do sistema (`calculations.test.ts`).

### `calcNationalization(params)` — custo de nacionalização de importação
```
valorAduaneiro = (fob + frete + seguro) * quantidade * câmbio
impostoImportacao = valorAduaneiro * iiRate
pis = valorAduaneiro * pisRate
cofins = valorAduaneiro * cofinsRate
baseIcms = (valorAduaneiro + II + PIS + COFINS + siscomexFixed) / icmsFactor   // ICMS "por dentro"
icms = baseIcms * icmsRate
custoTotal = baseIcms + customsOpCost
custoUnitario = custoTotal / quantidade
```

### `calcFixedReturn(params)` — renda fixa com IR regressivo
`grossReturn = principal * ((1+taxaMensal)^(dias/30) - 1)`. Alíquota de IR pela tabela regressiva brasileira: ≤180 dias → 22,5%; ≤360 → 20%; ≤720 → 17,5%; >720 → 15%.

### `calcReinvestment(params)` — quantidade máxima comprável com um capital
```
custoVariavelUnit = (fob+frete+seguro) * câmbio * (1+ii+pis+cofins) / icmsFactor
custoFixoLote = siscomexFixed/icmsFactor + customsOpCost
maxQuantity = floor((capital - custoFixoLote) / custoVariavelUnit)
carryover = capital - custoTotalImport   // sobra transportada ao próximo ciclo
```

### `calcProfitSplit(params)` — divisão de lucro investidor/empresa
```
netProfit = grossRevenue - salesTax - opExpenses + carryover - custoTotalImport
investorShare = netProfit * investorSplitPct
companyShare = netProfit - investorShare
capitalNext = custoTotalImport + investorShare   // capital "girando" para o próximo lote
```
Split é simétrico também em prejuízo (netProfit negativo se propaga proporcionalmente) — **exceto** no motor de ciclos reais (`actions-cycles.ts::recomputeCycle`), que aplica piso zero (prejuízo não é repassado ao investidor).

### `projectFutureBatches(inputs)` — projeção de N lotes sucessivos (motor do Simulador)
Para cada lote: calcula custo unitário, quantidade máxima com o capital disponível, receita, impostos/opex, lucro líquido, split investidor/empresa, ROI do lote, e o capital do próximo lote (`nextCapital = sobra + custoTotalImport + investorShare`). Interrompe a projeção se `maxUnits <= 0` em algum lote.

### `formatBRL` / `formatPercent`
Formatadores centrais (`Intl.NumberFormat pt-BR`), usados (com duplicação parcial em outros componentes — ver seção 12) por `MoneyDisplay`, `StatCard`, `StatementContainer`, gráficos e simulador.

---

## 11. Camada de Server Actions — Referência por Arquivo

> Padrão geral: `"use server"`, sem middleware central de autorização — cada função chama `getSession()` e checa `role` manualmente. Sem Zod (exceto onde indicado) — validação manual. Erros retornados como `{error: string}` em português; nunca lançam exceção para o client (com poucas exceções sem try/catch). `revalidatePath` (nunca `revalidateTag`) é o mecanismo de invalidação de cache.

- **`actions.ts`** (arquivo principal, 1966 linhas): autenticação (`loginPortalUser`, `loginAdmin`, `logout`, `updateMyPassword`), dashboard/extrato/portfólio do investidor, dashboard admin, CRUD de projeto/operação, custos de importação (`saveImportCosts` + `calcNationalization`), KYC (`approveKyc`/`rejectKyc`), status de operação (`updateOperationStatus`, notifica investidores em massa na abertura), simuladores soltos (`simulateFixedReturn`/`simulateImportCost`), `SystemConfig` (versionado, `getSystemConfig`/`updateSystemConfig`/`getConfigHistory`/`resetSystemConfigToDefaults`), suitability/qualificação CVM, oportunidades (`getOpenOpportunities`/`getOpportunityDetail`, expõem `riskLevel`/`ownerRating` do projeto) e `createInvestment` (validação de limite CVM anual de R$ 20k, suitability bloqueante com aceitação de Termo de Ciência de Risco para projetos acima da tolerância, gera o PIX e persiste `pixTxid`), `createProject`/`updateProjectRiskRating` (define/edita `riskLevel`/`ownerRating` de um `FundingProject`), documentos/contrato do investidor (`signContract` com captação de IP, User Agent e Hash SHA-256 da assinatura digital Nível 1), saques do investidor (`createWithdrawalRequest` — sem equivalente para `PROJECT_OWNER`, ver seção 8), notificações (`getMyNotifications`/`markNotificationRead`/`markAllNotificationsRead`), perfil self-service (`updateMyProfile`), gestão admin de aportes (`confirmInvestment` que calcula e grava a `withdrawalDeadline` de D+5 dias úteis, `cancelInvestment`) e saques (`approveWithdrawal`/`rejectWithdrawal`/`markWithdrawalPaid`), upload de contrato pelo admin (`uploadContractForInvestor`), `getContractDocument` (checagem de ownership para qualquer role não-`ADMIN`, IDOR corrigido — ver histórico na seção 12), e `requestInvestmentCancellation` (direito de arrependimento CVM do investidor em até 5 dias úteis).
- **`actions-2fa.ts`**: Server actions dedicadas ao ciclo de vida de autenticação multifator (`startTotpEnrollment`, `confirmTotpEnrollment`, `disableTotp`, `resetUserTotpAdmin`).
- **`actions-account.ts`**: sessões de dispositivo (`getMySessions`/`revokeSession`/`revokeOtherSessions`), preferências de notificação/exibição (`updateMyNotificationPrefs`/`updateMyDisplayPrefs`), LGPD (`exportMyData` — remove senha do payload, grava auditoria; `requestAccountDeletion` — soft flag, notifica admins).

- **`actions-crm.ts`**: CRUD de `Lead` com `LeadLog` automático em cada mutação (`createLead`/`updateLead`/`deleteLead`/`archiveLead`/`addLeadLog`), `convertLeadToInvestor` (migrado para `createUserWithInvite` — convite por link, não mais senha temporária em texto puro), CRUD de `Customer` (sem `updateCustomer` na UI, ver seção 6) com bloqueio de exclusão se houver `SalesOrder` vinculados.
- **`actions-cycles.ts`**: motor de fechamento financeiro — `getOperationCycles`, `registerCycleSale` (valida saldo do lote, cria/reaproveita ciclo `PENDING`, recalcula margem e ciclo), `deleteCycleSale` (bloqueado se ciclo não `PENDING`), `closeCycle` (`COMPLETED`, imutável, único ponto com `logAudit` neste arquivo). Helpers internos `recomputeLotMargin`/`recomputeCycle` aplicam piso zero ao prejuízo.
- **`actions-financial.ts`**: `getFinancialStats`/`getMonthlyRevenue`/`getRecentTransactions` (feed unificado Investment+CycleSale — paginação com bug potencial, ver seção 12)/`getSplitRules`/`saveSplitRules` (garante uma única `FinancialDistributionRule` ativa)/`getFinancialCashFlow` (recalcula impostos/opex com as taxas **vigentes**, não históricas).
- **`actions-import-lots.ts`**: `getImportLots`, `createImportLot` (calcula custo de nacionalização de referência com as taxas vigentes de `SystemConfig`), `updateLotStatus` (avanço estrito de 1 passo; notifica investidores confirmados/liquidados **e** o tomador do projeto; grava `ProjectTimelineEvent` tipo `LOT_STATUS_CHANGED`), `updateLotContractedRate` (câmbio efetivamente contratado do lote, Fase 6.4), `deleteImportLot` (bloqueado se houver documentos), `addLotDocument`/`deleteLotDocument`.
- **`actions-investors.ts`**: `getInvestorsAdmin`/`getInvestorDetail` (agrega ROI, projetos ativos), `createInvestor` (via FormData), `updateInvestor`, `unlockInvestorAccount`/`deleteInvestor`/`resetInvestorPassword` (todas com `logAudit`), `uploadInvestorDocument`/`deleteInvestorDocument`/`getDocumentContent`.
- **`actions-invite.ts`** (novo): `createUserWithInvite` (cria `User` INVESTOR/PROJECT_OWNER a partir do cadastro inline do simulador, gera `AccessInviteToken` e envia e-mail com link de ativação — checa sessão ADMIN internamente), `validateInviteToken`/`setPasswordFromInvite` (fluxo público de `/definir-senha`: valida token não expirado/não usado, seta a senha, cria `Session` e loga automaticamente).
- **`actions-lookup.ts`**: `lookupCep` (ViaCEP, timeout 8s), `lookupCnpj` (BrasilAPI, timeout 10s) — wrappers puros de API pública, sem chave, sem toque no banco.
- **`actions-payments.ts`** (novo): `createPaymentRequest`/`getOperationRecipients` (admin), `listPaymentRequests` (escopo automático por role/ownership), `getPaymentPix` (gera PIX sob demanda via `generatePixStatic`), `submitPaymentProof` (pagador anexa `Document` categoria "Comprovante"), `confirmPaymentReceived`/`rejectPayment` (admin). Cada mutação grava `ProjectTimelineEvent` e notifica a contraparte.
- **`actions-project-owner.ts`** (763 linhas, o mais extenso): 3 blocos — (A) onboarding via admin a partir de projeto existente (`createProjectOwnerAccount`, `uploadOwnerDocument`, `approveProjectOwnerAccess` — aprovação por projeto, `getProjectOwnerOnboarding`); (B) autoatendimento do tomador logado (`getMyOwnedProject(s)`, `getMyOperationDetailTomador` — valida ownership na query, `getMyCompanyDocuments`, `uploadMyCompanyDocument`, `updateMyOwnerProfile`); (C) CRUD administrativo direto (`getProjectOwnersAdmin`/`getProjectOwnerDetail`/`createProjectOwnerDirect`/`updateProjectOwner`/`unlockProjectOwnerAccount`/`deleteProjectOwner`/`resetProjectOwnerPassword`/upload-download de documentos). **Nenhuma escrita multi-tabela deste arquivo usa `$transaction`** (risco de inconsistência parcial, ver seção 12).
- **`actions-reports.ts`**: 100% leitura — `getInventoryReport`, `getFinancialReport`, `getLotTraceabilityReport`, `getOperationPerformanceReport`, `getReinvestmentProjectionReport`, `getTransactionHistoryReport` (sem paginação), `getDefaultersReport` (inadimplência, ordenado por antiguidade).
- **`actions-sales.ts`**: CRUD de `SalesOrder` (`getSalesOrders` paginado, `createSalesOrder` gera `orderNumber` via timestamp, `updateSalesOrder`, `deleteSalesOrder` — só se `RASCUNHO`/`CANCELADO`, `cancelSalesOrder` — idempotente).
- **`actions-simulations.ts`**: `getLeadOptions`/`getUserOptions` (admin), `saveSimulation` (aceita investidor e/ou tomador — existentes ou cadastro inline via `actions-invite.ts` — serializa JSON), `getSimulations` (escopo automático por `investorId`/`ownerId` se não-admin), `updateSimulationStatus` — a função de negócio mais crítica do arquivo (ver seção 9-A): atualiza o status do lado que decide (`investorStatus`/`ownerStatus`), só converte em projeto real (dentro de `prisma.$transaction`) quando todos os lados presentes aceitaram.
- **`actions-suppliers.ts`**: CRUD de `Supplier`, bloqueio de exclusão se houver `ImportLot` vinculados.
- **`actions-timeline.ts`** (novo): `getProjectTimeline` (leitura com checagem de ownership — admin, tomador do projeto, ou investidor com aporte na operação), `postAdminUpdate` (admin posta atualização livre na linha do tempo de um `FundingProject`, notifica tomador + investidores ativos).
- **`actions-users.ts`** (novo): `getUsersAdmin` (lista paginada unificada sobre `User`, sem fixar `role`, com filtro opcional), `getUserProfile360` (query agregadora da ficha 360° — investimentos/projetos conforme o papel via `computeInvestorStats`/`computeOwnerStats` de `user-stats.ts`, documentos, KYC, saques, simulações dos dois lados, cobranças, sessões, notificações e a auditoria cruzada por `actorId`/`entityId`; listas puramente informativas — documentos, KYC, saques, simulações, cobranças, sessões — são limitadas com `take` para não crescer sem limite em contas antigas, mas `investments`/`ownedProjects` ficam sem limite de propósito, para as estatísticas baterem com `getInvestorDetail`/tela do tomador), `adminRevokeUserSession` (revoga uma `Session` de qualquer usuário — não existia via admin antes, só autoatendimento em `actions-account.ts`). Não duplica CRUD: bloqueio/reset de senha/exclusão continuam em `actions-investors.ts`/`actions-project-owner.ts`, chamados condicionalmente pela UI conforme o papel.
- **`audit.ts`**: `logAudit(actor, action, entityType, entityId?, details?)` e `getAuditLog(take=100)` — utilitário puro, sem checagem de auth própria (o chamador é responsável por validar o papel antes de invocar).

---

## 12. Padrões Transversais, Convenções e Débito Técnico Conhecido

Estas observações foram levantadas em uma varredura completa do código e devem ser lidas por qualquer pessoa (ou agente) prestes a alterar as áreas citadas — **evite reintroduzir os mesmos problemas em código novo, e considere corrigi-los quando estiver mexendo na área**. A execução de `PLANO_IMPLEMENTACAO_GRATUITO.md` (Fases 0 a 4, concluídas em 2026-07-10) já corrigiu a maioria dos itens que constavam aqui — ver histórico abaixo dos itens ainda abertos.

4. **Transações Prisma ainda escassas**: além de `updateSimulationStatus` (caminho ACEITA), agora também usam `prisma.$transaction`: `createProjectOwnerAccount` (cria User + atualiza FundingProject), `approveProjectOwnerAccess` (atualiza FundingProject + User) e `convertLeadToInvestor` (cria User + atualiza Lead). Demais escritas multi-tabela do sistema (se houver) continuam sequenciais.
5. **Geração de códigos com possível colisão sem retry**: `ORD-${Date.now()}` (`actions-sales.ts`), `LOT-{ano}-{4 dígitos aleatórios}` (`actions-import-lots.ts`) e `OP-{ano}-{4 dígitos aleatórios}` (`actions-simulations.ts`) dependem de `P2002` (violação de unicidade) sendo tratado no catch, sem retry automático — sob alta concorrência, a criação falha e o usuário precisa tentar de novo manualmente.
6. **Paginação combinada potencialmente inconsistente** em `getRecentTransactions` (`actions-financial.ts`): `Investment` e `CycleSale` são paginados separadamente no Prisma e depois unidos/ordenados/cortados em memória (JS) — para páginas > 1, a combinação pode não refletir corretamente o total anunciado.

15. **Senha de demonstração do admin ainda ativa em produção**: `admin@aptrade.com.br`/`admin123` continua existindo até ser trocada manualmente no banco de produção (o autopreenchimento do botão de demo já foi corrigido — ver histórico). Ação manual pendente, fora do alcance de uma mudança de código.

### Itens levantados na auditoria de verificação de 2026-07-20 (ainda abertos)
22. **Geração de PDF no servidor é código morto**: o pipeline `@react-pdf/renderer` (`src/lib/pdf/*`) existe e compila, mas nenhuma das 4 funções `generate*PdfBuffer` é chamada por nenhum fluxo real — extrato, informe de rendimentos e proposta de simulação usam `window.print()`; o contrato assinado é um PDF enviado manualmente pelo admin, não gerado pelo `ContratoPDF.tsx`. Ver seção 2. Decidir entre conectar de fato ao R2 ou remover o módulo morto.
23. **`scripts/seed-turso.mts` sem trava de confirmação**: diferente de `prisma/seed.mts` (que já exige `--confirm-turso`/`SEED_CONFIRM_TURSO=1` por causa do incidente relatado na seção 1), este script se conecta direto no Turso assim que as credenciais estão no `.env` — sem pedir nenhuma confirmação — e recria usuários demo com senhas fixas (`admin123`, `123456`). Risco real de repetir o incidente de produção já documentado; precisa da mesma trava.
24. **`dev.db` versionado no Git**: o binário SQLite de desenvolvimento é commitado desde `59d2aab` e segue sendo modificado em commits recentes — carrega hashes bcrypt e dados de demonstração dentro do histórico do repositório. Não está no `.gitignore` (que também tem a linha `.env*` duplicada, inofensivo).
25. **Ações órfãs sem UI correspondente** (existem no server, sem botão/fluxo que as chame): `updateCustomer` (`actions-crm.ts`), `updateSalesOrder` (`actions-sales.ts`), `addLotDocument`/`deleteLotDocument` (`actions-import-lots.ts`), `createOperation` (`actions.ts` — hoje a única via real de criar `FundingOperation` é o aceite de simulação).
26. **`InvestmentSettings` sem efeito funcional**: os toggles `autoReinvest`/`notifyTransit`/`autoRedeem` do investidor persistem no banco mas não são lidos por nenhuma rotina (nem `closeCycle`/`recomputeCycle`, nem notificações diferenciadas de trânsito).
27. **Download de documento quebrado em `/dono-projeto/projetos/[id]`**: a seção "Documentos e Invoices da Operação" condiciona o link de download a `doc.base64Data`, que fica nulo para todo upload feito após a migração para R2 (grava só `storageKey`) — diferente de todos os outros pontos de download do sistema, que já resolvem `storageKey`/presigned URL corretamente.
28. **Sem canal de saque/repasse para o tomador**: `createWithdrawalRequest` é exclusivo de `INVESTOR`; não há equivalente para o `PROJECT_OWNER` receber o `companyShare` acumulado pela plataforma — não está claro se é decisão de produto (processo manual externo) ou gap.
29. **Informe de Rendimentos IRPF usa valor estimado, não real**: `ProfileContainer.tsx` calcula o rendimento exibido como `investedThisYear * 0.142` (ou `R$ 2.840,00` fixo sem aporte no ano) em vez de somar `netReturn`/`irAmount` reais dos investimentos do usuário — o documento gerado não deve ser tratado como comprovante fiscal confiável hoje.
30. **`SENTRY_AUTH_TOKEN` ausente do `.env.example`**: usado por `next.config.ts`/`withSentryConfig` para upload de sourcemaps, mas não documentado junto das outras variáveis do Sentry.
31. **`notificationclick` do Service Worker sempre redireciona para `/investidor/notificacoes`**, mesmo quando o clique vem de uma notificação push de um `PROJECT_OWNER` (deveria ir para `/dono-projeto/notificacoes`).
32. **Link "Editar Cadastro" da ficha 360° (`/admin/usuarios/[id]`) não trata `role === "ADMIN"`**: só decide entre `/admin/tomadores/${id}` e `/admin/investidores/${id}`; ao abrir a ficha de uma conta ADMIN e clicar em editar, cai em `/admin/investidores/<id>`, que não é a tela certa para esse papel (não quebra/404, mas é um destino semanticamente errado).
33. **Grande volume de trabalho não commitado no Git**: no momento desta auditoria (2026-07-20), praticamente toda a implementação das Fases 0-7 (2FA, R2, PDF, Inngest, timeline, cobranças, ficha 360°, testes E2E etc.) existe apenas no working tree — o HEAD do Git ainda está em `63a9dd1` (10/07), e dezenas de arquivos/módulos inteiros descritos neste documento estão como `modified`/`untracked` (`git status`), incluindo `src/lib/actions-2fa.ts`, `actions-account.ts`, `actions-cycles.ts`, `actions-invite.ts`, `actions-payments.ts`, `actions-timeline.ts`, `actions-users.ts`, `audit.ts`, todo `src/components/account/`, `src/app/admin/(dashboard)/usuarios/`, `src/app/admin/(dashboard)/seguranca/`, `e2e/`, migrations do Prisma, etc. Enquanto isso não for commitado (e revisado quanto a segredos antes do commit — `.env` local já contém credenciais reais do Turso), esse trabalho não está versionado nem necessariamente implantado/backupado.
34. **`dev.db` sem histórico de migrations rastreado**: `prisma migrate dev` detecta que o banco local não tem a tabela `_prisma_migrations` (confirmado em 2026-07-20), mesmo havendo migrations em `prisma/migrations/` — ou seja, `dev.db` foi montado via `db push`/edição manual, nunca através das migrations que o repositório versiona. Qualquer `prisma migrate dev` normal neste banco pede reset completo (perda de dados). A migration `add_pix_txid` desta tarefa foi aplicada manualmente (SQL direto + `prisma generate`) para não arriscar isso. Corrigir de verdade exige rebaselinar o histórico (`prisma migrate resolve --applied <nome>` para cada migration existente, em ordem) — não feito aqui por ser uma operação sensível fora do escopo pedido.
35. **Rate limiting não cobre actions de upload**: `isRateLimited` (Upstash) está aplicado nos 4 pontos de login (`loginPortalUser`, `loginAdmin`, `completeLoginWithTotp`, `completeLoginAdminWithTotp`), mas não em nenhuma action de upload de documento, como o plano gratuito também previa. Baixa prioridade — uploads já exigem sessão autenticada.
36. **E2E não cobre o caminho de login com TOTP**: `e2e/login.spec.ts` testa só o login sem 2FA; não há cenário gerando um código TOTP válido para exercitar `completeLoginWithTotp`/`completeLoginAdminWithTotp` de ponta a ponta.

### Itens corrigidos (execução dos gaps reais do `PLANO_IMPLEMENTACAO_GRATUITO.md`, 2026-07-20)
Conferência de todas as Fases 5-7 do plano contra o código real: a maior parte já estava implementada (checkboxes do plano estavam desatualizados, não o código) — atualizados para `[x]`. Os gaps de verdade encontrados e corrigidos nesta tarefa:
- **Janela de tolerância do TOTP (Fase 5.1)**: `authenticator.options` do `otplib` nunca tinha sido configurado (tolerância zero a drift de relógio) — centralizado em `src/lib/totp.ts` (`window: 1`), consumido por `auth.ts` e `actions-2fa.ts`.
- **Auditoria de uso de código de recuperação 2FA (Fase 5.1)**: `completeTotpLogin` (`auth.ts`) passou a gravar `logAudit(TOTP_RECOVERY_CODE_USED)` quando um código de recuperação é consumido no login (antes só ativação/desativação eram auditadas).
- **`riskLevel`/`ownerRating` sem UI nenhuma (Fase 6.3/6.4)**: os campos existiam no `schema.prisma` e `riskLevel` já era usado na lógica de bloqueio de `createInvestment`, mas nenhuma tela permitia ao admin defini-los nem exibia ao investidor. Criado `RiskRatingPanel` (`/admin/projetos/[id]`, action `updateProjectRiskRating`) e adicionados os dois campos ao formulário de criação (`ProjectForm`); badges de risco/rating agora aparecem em `/investidor/oportunidades` e `/investidor/oportunidades/[id]`.
- **`ImportLot.contractedRate` sem UI nenhuma (Fase 6.4)**: campo existia no schema mas nunca era lido nem escrito por nenhuma tela. Adicionada edição inline em `/admin/importacao/lotes` (`updateLotContractedRate`) e a média por operação (estimado x contratado) no relatório "Performance por Operação".
- **`Investment.pixTxid` nunca existia (Fase 4.2)**: o plano previa persistir o txid usado no BR Code para conciliação bancária; o campo nunca tinha sido adicionado ao schema. Adicionado (migration `add_pix_txid`, aplicada manualmente por causa do item 34 da seção 12 — ver nota), `generatePixStatic` passou a retornar o `txid` limpo e `createInvestment` grava no Investment recém-criado.
- **Testes de integração faltantes (Fase 7.1)**: adicionados a `src/lib/__tests__/actions.test.ts` — piso zero de prejuízo em `recomputeCycle`, imutabilidade de `closeCycle`/`deleteCycleSale` em ciclo `COMPLETED`, saldo de saque (cálculo e bloqueio sem PIX), e `updateSimulationStatus` (ACEITA) confirmando que só converte em projeto quando os dois lados aceitaram. 15 testes de integração + 7 unitários de cálculo = 22 no total.
- **Achado colateral**: `dev.db` não tem a tabela `_prisma_migrations`, apesar de existirem 5 migrations versionadas — `prisma migrate dev` pede reset completo do banco local. Ver item 34 da lista acima; a migration desta tarefa foi aplicada manualmente para não arriscar os dados locais.

### Itens corrigidos (Lotes 3 e 4 do `PLANO_IMPLEMENTACAO_GRATUITO.md` + fix de produção, 2026-07-10)
- **Auditoria completa no CRUD secundário**: `logAudit` agora também cobre `Lead` (criado/atualizado/excluído/arquivado/convertido), `Customer` (criado/atualizado/excluído), `Supplier` (criado/atualizado/excluído), `SalesOrder` (criado/atualizado/excluído/cancelado) e `ImportLot` (criado/status alterado/excluído) — novas constantes em `audit-actions.ts`. Item da seção 12 removido.
- **Lote 3 e 4 do `next-safe-action` concluídos**: todos os CRUDs administrativos e leituras que ainda usavam `getSession()` manual foram migrados para `adminAction` + Zod: `actions-suppliers.ts`, `actions-import-lots.ts`, `actions-crm.ts` (Lead e Customer), `actions-sales.ts`, `actions-investors.ts` (CRUD completo do investidor pelo admin) e o bloco "ADMIN - PROJECT OWNER DIRECT CRUD" de `actions-project-owner.ts` (equivalente ao de investidores, mas para tomadores), além de `createProject`/`createOperation`/`getDashboardStats`/`getRecentProjects`/`getOperationsList`/`getInvestorsList` em `actions.ts`. Todos os client components que chamavam essas actions foram atualizados para o padrão `{data, serverError, validationErrors}` via `getActionError()` (`safe-action-client.ts`). **Fora do escopo, deliberadamente**: as ~15 actions de autoatendimento do portal do tomador (`getMyOwnedProject`, `updateMyOwnerProfile`, `uploadMyCompanyDocument` etc.) — não são telas administrativas e já tinham suas próprias checagens de sessão/ownership.
- **Bug real de produção encontrado e corrigido**: `/login` e `/admin/login` chamavam `router.push(...)` no fluxo de conclusão do 2FA (TOTP) sem nunca importar `useRouter` — qualquer conta com 2FA ativo travava ao inserir o código correto, pois o redirecionamento pós-login lançava `ReferenceError: router is not defined`. Corrigido adicionando `useRouter()` nos dois componentes.
- **Regressão em `prisma.config.ts`**: a CLI do Prisma (`db push`/`migrate dev`, usada pelos testes de integração) estava priorizando `TURSO_DATABASE_URL` sobre `DATABASE_URL` — como o motor de migração do Prisma não fala o protocolo `libsql://` diretamente (só o driver adapter em runtime consegue), isso quebrava `npm test` sempre que as credenciais do Turso estivessem configuradas localmente. Corrigido para a CLI sempre usar o banco local.
- **Schema do Turso de produção estava defasado**: faltavam as tabelas `sessions`, `audit_logs`, `push_subscriptions` e ~35 colunas em `users`/`funding_projects`/`investments`/`import_lots`/`cycle_sales`/`operation_cycles`/`kyc_documents`/`system_configs` (tudo que as Fases 3-6 adicionaram ao `schema.prisma` nunca tinha sido replicado lá, só no `dev.db` local) — causava erros silenciosos de "credenciais inválidas" no login porque a query batia em colunas inexistentes (ex.: `totpEnabled`). Sincronizado via `ALTER TABLE`/`CREATE TABLE` aditivos direto no Turso (sem perda de dados, com verificação de contagem de linhas antes/depois na única mudança destrutiva — rebuild de `documents` para tornar `base64Data` opcional).

### Itens corrigidos (segunda rodada — completando os pendentes do plano, 2026-07-10)
Todos os itens 16-21 anteriores (Web Push incompleto, KYC+ parcial, assinatura eletrônica só no backend, `InvestmentSettings` em localStorage, TanStack Table ausente, testes E2E inexistentes) foram implementados e removidos desta lista. Além disso, esta rodada corrigiu bugs adicionais encontrados durante a implementação:
- **Web Push ponta-a-ponta**: `savePushSubscription`/`removePushSubscription`/`getVapidPublicKey`/`getMyPushSubscriptionStatus` (`actions-account.ts`), componente de opt-in `PushNotificationsPanel` (perfil do investidor e do tomador), listeners `push`/`notificationclick` em `src/app/sw.ts`. `updateLotStatus` (`actions-import-lots.ts`) passou a notificar via `notify()` em vez de `Notification.createMany` direto, disparando e-mail/push de verdade no caso de uso prioritário do plano (mudança de status de carga).
- **KYC+**: `getInvestorKyc` agora compara a razão social e situação cadastral via `lookupCnpj` para investidores PJ e expõe divergências na tela; `KycActions.tsx` ganhou um checklist estruturado (documento legível / foto confere / dados conferem) persistido como JSON em `reviewNote`; `approveProjectOwnerAccess` passou a exigir ao menos um documento enviado para o projeto antes de liberar o acesso do tomador.
- **Assinatura eletrônica simplificada**: `signContract` não recebe mais um arquivo re-enviado pelo investidor — recalcula o hash SHA-256 do **próprio contrato já disponibilizado pelo admin** (via `downloadBuffer` novo em `storage.ts`), exige a senha do investidor como segundo fator, e elimina o fluxo antigo de baixar/assinar fora/reenviar (`ContractSign.tsx` reescrito).
- **`InvestmentSettings` migrado**: colunas `autoReinvest`/`notifyTransit`/`autoRedeem` em `Investment`, action `updateInvestmentSettings`, componente agora persistido de verdade e finalmente montado em `/investidor/portfolio/[id]` (antes existia mas não era usado em nenhuma página).
- **TanStack Table**: `ReportDataTable` (ordenação, paginação e filtro client-side) substituindo a tabela HTML genérica em `/admin/relatorios`.
- **Testes E2E**: `playwright.config.ts`, `scripts/seed-e2e.mts` (banco `e2e.db` dedicado e descartável), `e2e/*.spec.ts` cobrindo os 5 fluxos do plano (login, aporte com PIX, assinatura, saque, fechamento de ciclo), script `test:e2e`, workflow `.github/workflows/ci.yml`.
- **Bug real encontrado via E2E — PIX nunca aparecia para o investidor**: `InvestForm.tsx` lia `result.data.pix`, mas a action `createInvestment` retorna `{ success, data: { investmentId, pix } }` — um nível aninhado a mais. O QR Code/copia-e-cola nunca era exibido em produção; corrigido.
- **IDOR em `getOperationDetail`**: a função não checava sessão nem filtrava por dono — qualquer usuário autenticado podia ver nomes, e-mails e dados financeiros de **todos os investidores** de qualquer operação via `/investidor/portfolio/{operationId}`. Corrigido: exige `role === "INVESTOR"` e retorna apenas o(s) investimento(s) do próprio usuário.
- **`prisma.ts` ignorava `DATABASE_URL` em desenvolvimento local**: o caminho do SQLite local era hardcoded para `dev.db`, ignorando a env var (usada só para detectar credenciais do Turso). Corrigido para respeitar `DATABASE_URL` quando definida (necessário para o banco dedicado de testes E2E), com fallback para `dev.db`.
- **Migration ausente para as Fases 2-6**: nenhuma migration formal existia para os campos/tabelas novos (2FA, PushSubscription, riskLevel, contractHash, storageKey etc.) — só `db push` ad-hoc. Gerada uma migration de baseline sem perda de dados (`20260710192137_baseline_fases_2_a_6`), mais a migration normal para as novas colunas de `Investment` desta rodada.
- **2FA obrigatório para ADMIN**: não havia nenhuma tela nem trava — criada `/admin/seguranca` e enforcement em `src/proxy.ts` (que roda em runtime Node.js nesta versão do Next.js, permitindo consultar o Prisma direto ali).
- **Loop de redirecionamento na conta demo do admin (2026-07-20)**: `admin@aptrade.com.br` (preenchida pelo botão "Preencher dados de demonstração" do `/admin/login`, só visível fora de produção) tem `totpEnabled=false` no banco — um enrollment de TOTP foi iniciado (`totpSecret` setado) e nunca confirmado. Isso fazia o enforcement de `src/proxy.ts` mandar essa conta para `/admin/seguranca` em todo login, impedindo o uso do resto do painel. Corrigido com uma isenção nominal por e-mail em `proxy.ts` (`DEMO_ADMIN_EMAIL`), condicionada a `NODE_ENV !== "production"` — não afeta o enforcement real em produção nem outras contas ADMIN.
- **Sentry nunca era inicializado**: faltava `src/instrumentation.ts` e `next.config.ts` não estava envolvido com `withSentryConfig`.
- Erros de build corrigidos: `"use server"` exportando valor não-async (`exchange.ts`), `route.ts` do Inngest exportando o client (proibido pelo App Router — movido para `src/lib/inngest.ts`), API antiga do `inngest.createFunction`, tipos de `renderToBuffer`/`pix-utils`, `base64Data: string|null` incompatível em 6 funções de download de documento, `otplib@13` sem a API `authenticator` (fixado em `12.0.1`), storage mock local que descartava arquivos e apontava para rotas inexistentes (implementado storage real em `.local-storage/` + rota `/api/mock-download`).

### Itens corrigidos (Fases 5 e 6 do `PLANO_IMPLEMENTACAO_GRATUITO.md`, 2026-07-10)
- **Segurança da Conta & 2FA (Fase 5.1):** Lógica completa de ativação e confirmação de 2FA TOTP por usuário investidor e admin, integrando os formulários de login condicional e gerador/confirmador na tela de perfil do investidor. **2FA obrigatório para ADMIN** foi adicionado numa segunda passada (ver abaixo).
- **Controle de Rate Limiting (Fase 5.2):** Proteção deslizante por IP nos endpoints de login integrada de modo fail-open para não quebrar a usabilidade local.
- **Taxas Históricas de Ciclo (Fase 6.1):** Ciclos financeiros salvam e aplicam snapshot de impostos e despesas operacionais no fechamento (`closeCycle`), eliminando o recálculo com taxas vigentes em `getFinancialCashFlow`.
- **Janela de Desistência CVM 88 (Fase 6.2):** Implementação da janela de arrependimento (D+5 dias úteis) calculada dinamicamente via calendário nacional com botão de autoatendimento para cancelamento e liberação de fundos.
- **Suitability Bloqueante (Fase 6.3):** Bloqueio de aportes para operações acima da tolerância de risco do investidor, com aceite explícito do Termo de Ciência de Risco. As 5 regras acima estão cobertas por testes de integração reais em `src/lib/__tests__/actions.test.ts` (17 testes, banco SQLite descartável) — rodar com `npm test`.

### Itens corrigidos (Fases 1, 2, 3 e 4 do `PLANO_IMPLEMENTACAO_GRATUITO.md`, 2026-07-10)
- **Autorização Centralizada & Safe Actions (Fase 1.1):** Migradas as ações críticas de aporte, resgates, ciclos e KYC para `next-safe-action` (`adminAction`/`investorAction`/`authAction`), centralizando validação Zod e autorização por papel. Lotes 3 e 4 (CRUDs administrativos e leituras) concluídos numa rodada posterior — ver "Itens corrigidos (Lotes 3 e 4..." abaixo.
- **Validação de CPF/CNPJ (Fase 1.2):** Integrada a biblioteca `cpf-cnpj-validator` (`src/lib/cpf-cnpj.ts`) validando dígitos verificadores em `lookupCnpj` e nas actions de criação/edição de investidor, tomador, cliente e lead.
- **Formatação Monetária Unificada (Fase 1.3):** `splitBRL`/`splitFormattedBRL` centralizados em `calculations.ts`, consumidos por `MoneyDisplay`, `StatCard` e `StatementContainer`.
- **Cotação Centralizada (Fase 1.3):** O `Header` consome `getUsdBrlRate()` de `lib/exchange.ts` em vez de fazer fetch próprio.
- **Integração com Cloudflare R2 (Fase 2.1):** Documentos migrados de base64-na-tabela para `storageKey` + presigned URLs de 5 min (`src/lib/storage.ts`). **Sem credenciais de R2** (dev local), o storage cai num modo mock que persiste de fato em `.local-storage/` (fora do controle de versão) e serve via `/api/mock-download` — isso foi corrigido numa segunda passada (o mock original apontava para rotas que não existiam e descartava os arquivos).
- **PDFs em React no Servidor (Fase 2.2):** `@react-pdf/renderer` gera `ExtratoPDF`, `InformeRendimentosPDF`, `PropostaSimulacaoPDF` e `ContratoPDF` (`src/lib/pdf/`). Bugs de layout/texto corrigidos numa segunda passada (ver abaixo).
- **Comunicação Multicanal (Fases 3.1 & 3.2):** `src/lib/notify.ts` envia e-mail (Resend, no-op silencioso sem `RESEND_API_KEY`) e Web Push (sem-op sem VAPID). **Importante:** o envio de Web Push está implementado, mas o recebimento não — não existe nenhuma action para o usuário se inscrever (`savePushSubscription`) nem listener de `push` no service worker (`src/app/sw.ts`), então nenhuma notificação chega de fato ao navegador hoje. Ver seção 12 item 16.
- **Filas com Inngest (Fase 3.3):** Route handler em `src/app/api/inngest/route.ts`, client separado em `src/lib/inngest.ts` (route handlers do App Router só podem exportar os métodos HTTP — exportar o client direto do `route.ts` quebrava o build). O evento `app/opportunity.created` que dispara a notificação em massa não é emitido por nenhum código ainda (a função existe mas não é acionada); só o cron diário roda de fato.
- **PIX Estático Local (Fases 4.1 & 4.2):** `src/lib/pix.ts` gera o payload EMV via `createStaticPix`/`toBRCode()` (`pix-utils`) + QR Code. A versão original usava uma API inexistente do pacote (`QrCodePix`) e um fallback com CRC hardcoded inválido que rodava sempre — corrigido numa segunda passada.

### Correções de uma segunda passada de verificação (2026-07-10, mesmo dia)
Após a aplicação inicial das Fases 0–7, uma verificação teve que corrigir os seguintes problemas antes do sistema compilar e funcionar de fato — `npx tsc --noEmit`, `npm test` e `npm run build` (build de produção completo) passam limpos ao final:
- **`otplib` v13 quebrava todo o 2FA**: a versão instalada por padrão (`^13.4.1`) é uma reescrita completa da lib e não exporta mais `authenticator` (API usada em `auth.ts` e `actions-2fa.ts`). Fixado em `12.0.1` (última versão com a API clássica).
- **Migração de banco nunca foi gerada**: todos os campos/tabelas novos das Fases 2–6 (`totpSecret`, `PushSubscription`, `riskLevel`, `contractHash`, `withdrawalDeadline`, `storageKey`, etc.) foram aplicados só via edição do `schema.prisma` + `db push` ad-hoc, sem nunca rodar `prisma migrate dev` — violando a própria regra 3 do `PLANO_IMPLEMENTACAO_GRATUITO.md`. Um `prisma migrate deploy` em produção não teria criado nenhuma dessas colunas. Corrigido gerando uma migration de baseline (`20260710192137_baseline_fases_2_a_6`) a partir do diff real do banco, sem perda de dados.
- **Sentry nunca era carregado**: existiam `sentry.client/server/edge.config.ts`, mas faltava `src/instrumentation.ts` e o `next.config.ts` não estava envolvido com `withSentryConfig` — o SDK nunca era inicializado. Corrigido.
- **2FA obrigatório para ADMIN não existia de fato**: não havia nenhuma tela no admin para configurar 2FA (só existia no perfil do investidor) nem trava alguma. Criada `/admin/seguranca` (com `TwoFactorPanel` configurado para redirecionar para `/admin` automaticamente após a conclusão) e trava em `src/proxy.ts` — nesta versão do Next.js o proxy roda em runtime Node.js por padrão, então dá para consultar `totpEnabled` direto no Prisma antes de liberar qualquer rota `/admin/*`.
- Diversos erros de build (`"use server"` exportando valor não-async em `exchange.ts`; `route.ts` do Inngest exportando o client Inngest, proibido pelo App Router; API antiga de 3 argumentos do `inngest.createFunction`; tipos incompatíveis em `renderToBuffer`/`pix-utils`) e de tipos (`base64Data: string|null` incompatível em 6 funções de download de documento) foram corrigidos.
- Removido um segundo `generator` do Prisma (`client_default`, usando `prisma-client-js`) que não era consumido por nada no código e só gerava saída morta.
- Unificado `NEXT_PUBLIC_BASE_URL`/`NEXT_PUBLIC_APP_URL` (dois nomes para a mesma env var) em `NEXT_PUBLIC_APP_URL`.
- `.env.example` completado com todas as variáveis novas (R2, Resend, VAPID, PIX, Upstash, Sentry).

### Itens corrigidos (Fase 0 do `PLANO_IMPLEMENTACAO_GRATUITO.md`, 2026-07-10)
- **IDOR em `getContractDocument`** (`actions.ts`): a checagem de ownership agora se aplica a qualquer role não-`ADMIN` (`session.role !== "ADMIN" && doc.userId !== session.id`), não apenas a `INVESTOR` — fechando o acesso indevido que um `PROJECT_OWNER` autenticado teria a contratos de terceiros.
- **`JWT_SECRET` fail-hard em produção** (`auth.ts`): sem a env var, o boot falha em produção (exceto durante `next build`, via checagem de `NEXT_PHASE`); em desenvolvimento apenas emite um aviso e usa um fallback local. Documentado em `.env.example`.
- **Dados de demonstração escondidos em produção**: os botões "Preencher Teste" (Investidor, Tomador, Fornecedor, Cliente, Lead) e "Preencher dados de demonstração" (login admin e login de portal) agora só renderizam quando `process.env.NODE_ENV !== "production"`, no mesmo padrão que já existia em `ProjectForm.tsx`.
- **`revalidatePath` adicionado** em `createProject`, `createOperation`, `saveImportCosts` e `updateOperationStatus`.
- **Leituras administrativas blindadas**: `getDashboardStats`, `getRecentProjects` e `getOperationsList` agora exigem sessão `ADMIN` (lançam erro se não autenticado/autorizado); `getInvestorsList` retorna `{ error }` em vez de um array vazio silencioso.
- **`revalidateCycleRoutes` (`actions-cycles.ts`) — correção do diagnóstico anterior**: ao verificar a rota `/dono-projeto/projetos/[id]/page.tsx`, confirmou-se que o parâmetro `[id]` **é de fato um `operationId`** (a página chama `getMyOperationDetailTomador(id)`), não um `projectId` como havia sido presumido. Ou seja, `revalidatePath(`/dono-projeto/projetos/${operationId}`)` já estava correto — o item anterior (que apontava isso como bug) era um falso positivo e foi removido desta lista.


---

## 13. Regra de Manutenção Deste Documento (imutável)

- **Toda vez que uma nova função, tela, server action, modelo Prisma, componente relevante ou regra de negócio for adicionado, alterado de forma significativa, ou removido**, este arquivo (`CONTEXTO_PROJETO.md`) deve ser atualizado **na mesma tarefa** — não depois, não "quando der tempo".
- Isso inclui: novas rotas/páginas, novos campos no `schema.prisma`, novas server actions ou mudança de comportamento em uma existente, novos componentes compartilhados, mudanças na stack (novas libs, mudança de banco, novo provedor de storage), e correção de qualquer item listado na seção 12 (remova o item da lista quando corrigido).
- Esta regra também está referenciada em `AGENTS.md` para que fique visível a qualquer sessão de trabalho (humana ou agente) neste repositório.
- Ao atualizar, prefira **editar a seção relevante** em vez de duplicar conteúdo — este documento deve continuar sendo uma única fonte de verdade coesa, não um changelog cronológico.
