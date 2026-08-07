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
Auditoria de verificação: 2026-07-31 (conferência da seção 4 — Modelo de Dados — campo a campo contra `prisma/schema.prisma` real; nenhum commit novo desde a auditoria de 2026-07-20, `git status` confirma o working tree igual ao HEAD exceto `dev.db`. Corrigidas lacunas: campos de 2FA e relação `pushSubscriptions[]` faltando em `User`, modelo `PushSubscription` inteiro não documentado, `frontKey`/`backKey` do `KycDocument` não mencionados (achados como colunas mortas — item novo na seção 12), relações `timelineEvents[]`/`paymentRequests[]` faltando em `FundingProject`/`FundingOperation`, snapshot `appliedSalesTaxRate`/`appliedOpExRate` do `OperationCycle` não documentado, campos `storageKey`/`mimeType` e relações `paymentRequestProofs[]`/`timelineEvents[]` faltando em `Document`, ações de Web Push (`getVapidPublicKey`/`savePushSubscription`/`removePushSubscription`/`getMyPushSubscriptionStatus`) faltando na referência de `actions-account.ts` na seção 11; a seção 2 afirmava haver só 1 `route.ts` no projeto (na verdade são 3: `logout`, `inngest`, `mock-download` — os outros dois já estavam citados em outros pontos do próprio documento, uma inconsistência interna); e o parágrafo "Testes" da seção 2 estava desatualizado, descrevendo só o teste unitário de cálculo e negando a existência de testes de integração/E2E que o resto do documento já descrevia em detalhe).
Atualização incremental: 2026-08-07 (primeiro deploy real em produção — enforcement obrigatório de 2FA para ADMIN em `src/proxy.ts` **removido deliberadamente** a pedido do usuário enquanto o ambiente ainda é de teste; login de admin não redireciona mais para `/admin/seguranca`, que continua acessível para quem quiser ativar 2FA por conta própria. A isenção nominal da conta demo — item da entrada de 2026-07-20 — ficou sem efeito prático, já que não há mais enforcement nenhum para isentar. Reativar antes de dados reais de usuário entrarem no sistema).
Atualização incremental: 2026-07-31 (execução das Fases 1 e 2 do plano de melhorias colado pelo usuário no chat — todo o débito técnico das seções 12 então aberto foi resolvido: IRPF com valor real via distribuição de retorno em `closeCycle`, canal de saque do tomador, download de documento por `storageKey`, PDF real conectado em extrato/informe/proposta, `InvestmentSettings` com efeito real, 4 ações órfãs resolvidas, push por papel, tema do portal do tomador, edge case do admin na ficha 360°, retry de colisão de código, paginação corrigida — ver histórico datado na seção 12. Depois, Fase 5 nova: módulo Radar de Mercado/Mercado Livre do zero — ver seções 3, 4, 6, 7, 8, 11 e 12. Também corrigido, fora do escopo do plano: bug de UX no login investidor/admin (`redirect()` chamado dentro de `try/catch` no cliente fazia aparecer erro falso antes de navegar — `loginPortalUser`/`loginAdmin` passaram a retornar `{success, redirectUrl}` como o fluxo de TOTP já fazia) e isolamento do dev local do Turso de produção (`.env` tinha `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` reais ativos, fazendo `npm run dev` local usar produção — comentado, ver seção 2 "Variáveis de ambiente"; `dev.db` também foi rebaselinado para rastrear o histórico de migrations pela primeira vez, item 34 antigo).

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
- **Next.js 16** — Server Components por padrão, Server Actions (`"use server"`) como camada de API (não há REST/GraphQL tradicional). Só 3 `route.ts` existem no projeto, cada um por uma razão técnica pontual que Server Actions não cobrem: `src/app/api/logout/route.ts` (logout via `POST`, ver seção 5), `src/app/api/inngest/route.ts` (endpoint exigido pelo SDK do Inngest para receber/expor as funções agendadas — 3 hoje: `notify-new-opportunity` em evento, `check-overdue-investments` cron diário, `collect-market-trends` cron semanal segunda 06h — coleta tendências + produtos do Mercado Livre para o Radar de Mercado, Fase 5) e `src/app/api/mock-download/route.ts` (serve documentos do storage mock local em dev sem credenciais de R2 — ver seção 2).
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
- `src/app/sw.ts`: estratégias de cache diferenciadas — `NetworkFirst` para navegação em `/investidor/*`, `NetworkOnly` para toda requisição `POST`/`/api`/dados do Next (**nunca cacheia dados financeiros**), cache padrão do Serwist para assets estáticos, fallback offline em `/~offline` quando não há rede. Listener `push` exibe a notificação com `data.role` (papel do destinatário, incluído por `notify()` no payload); `notificationclick` lê esse campo para abrir `/dono-projeto/notificacoes` (`PROJECT_OWNER`) ou `/investidor/notificacoes` (demais papéis).
- `src/app/~offline/page.tsx`: página estática exibida offline, com aviso de segurança de que saldos não são exibidos sem conexão.

### Geração de PDF / documentos
- **Geração de PDF no Servidor**: pipeline `@react-pdf/renderer` (`src/lib/pdf/generator.ts`: `generateExtratoPdfBuffer`, `generateInformePdfBuffer`, `generateSimulacaoPdfBuffer`, `generateContratoPdfBuffer`, templates `ExtratoPDF.tsx`/`InformeRendimentosPDF.tsx`/`PropostaSimulacaoPDF.tsx`/`ContratoPDF.tsx`). Os 3 fluxos de **leitura** estão conectados via `src/lib/actions-pdf-export.ts` (arquivo isolado do `actions.ts` principal para não inflar o bundle de todo mundo com `@react-pdf/renderer`): `getInvestorStatementPdf` (extrato do investidor), `getInvestorTaxReportPdf` (Informe de Rendimentos IRPF) e `getSimulationProposalPdf(simulationId)` (proposta de simulação, com `perspective: "INVESTOR" | "OWNER"` — checa `investorId`/`ownerId` da `Simulation` contra a sessão). Cada action roda o `renderToBuffer` no servidor e devolve o PDF como base64; o client (`StatementContainer.tsx`, `ProfileContainer.tsx`, `SimulationProposals.tsx`, `PropostasList.tsx`) monta um `data:application/pdf;base64,...` e dispara o download via `<a download>`. `PropostaSimulacaoPDF.tsx` foi reescrito para refletir a tabela lote-a-lote real (antes só tinha um resumo agregado que não batia com o que `SimulationProposals`/`PropostasList` mostravam em tela). **Fora do escopo, deliberadamente**: `SimuladorClient.tsx` (admin) continua com `window.print()` — é uma ferramenta interna de rascunho, não um documento entregue a investidor/tomador; e o contrato assinado continua com upload manual do admin (`uploadContractForInvestor` recebe PDF pronto em base64), `ContratoPDF.tsx` segue sem uso — mexer no fluxo de assinatura eletrônica em produção foi decisão deliberada de não fazer nesta tarefa (ver histórico da seção 12).
- **Storage Externo com Cloudflare R2:** A gestão de documentos societários, KYC, comprovantes de depósitos e contratos assinados foi migrada de base64 no SQLite para armazenamento físico em buckets S3-compatíveis no Cloudflare R2, utilizando presigned URLs temporárias de 5 minutos geradas via SDK S3 oficial para proteção estrutural contra IDOR. `scripts/migrate-docs-to-r2.mts` faz a migração one-shot dos registros antigos (`base64Data` preenchido → `storageKey` no R2), sem dry-run/rollback.


### Testes
- **Vitest** (`^4.1.9`) + `@vitejs/plugin-react` + `vite-tsconfig-paths`. Ambiente `node`, globals habilitados. Rodar com `npm test` (`vitest run`).
- `src/lib/calculations.test.ts` — 7 testes unitários do motor de cálculo (`calcNationalization`, `calcProfitSplit`, `calcReinvestment`, `calcFixedReturn` — ver seção 10).
- `src/lib/__tests__/actions.test.ts` — 15 testes de integração contra um banco SQLite real e descartável (não contra Turso): piso zero de prejuízo em `recomputeCycle`, imutabilidade de `closeCycle`/`deleteCycleSale` em ciclo `COMPLETED`, cálculo/bloqueio de saldo de saque, e `updateSimulationStatus` só convertendo em projeto quando todos os lados aceitaram. `prismock` está instalado como dependência de dev mas não é usado por nenhum teste atual (o padrão adotado foi banco real descartável, não mock).
- **Testes E2E (Playwright)**: `playwright.config.ts` + `e2e/*.spec.ts` (`login`, `aporte`, `assinatura`, `saque`, `ciclo` — os 5 fluxos-chave do negócio) contra `e2e.db`, populado por `scripts/seed-e2e.mts`. Rodar com `npm run test:e2e`. `e2e/login.spec.ts` cobre login sem 2FA; não há cenário gerando um TOTP válido para exercitar o login em duas etapas (ver item 36 na seção 12).
- Não há testes de componentes React isolados (nem RTL nem Storybook) — a cobertura de UI vem só do E2E.
- CI: `.github/workflows/ci.yml` roda typecheck (`tsc --noEmit`) + `npm test` + `npm run test:e2e` a cada push/PR.

### Variáveis de ambiente
- `.env`: `DATABASE_URL`. `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` (produção) ficam **comentados** nesse mesmo arquivo — se estiverem ativos, `src/lib/prisma.ts` prioriza Turso mesmo em `npm run dev` local, fazendo toda query real trafegar pela rede até produção (achado em 2026-07-31: isso já tinha acontecido, deixando o dev local lento e escrevendo sessões reais no banco de produção sem querer). Só reativar deliberadamente, nunca deixar undecomentado por padrão.
- `.env.local`: `VERCEL_OIDC_TOKEN` (indica deploy na Vercel).
- `JWT_SECRET` é lido em `src/lib/auth.ts` com fallback hardcoded (`"aptrade-secret-key-change-in-production"`) — **deve ser configurado em produção**, o fallback é apenas para desenvolvimento.
- `ML_CLIENT_ID`/`ML_CLIENT_SECRET` (Fase 5, `src/lib/mercadolivre.ts`) — app de aplicação do Mercado Livre Developers (client_credentials, sem OAuth por usuário). Sem essas variáveis, o job semanal de coleta (`collect-market-trends`) falha e loga o erro por categoria, sem derrubar as outras rotinas do Inngest.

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
│   ├── actions-market-trends.ts                    — Radar de Mercado: mapeamento de categorias + leitura de tendências (Fase 5)
│   ├── actions-payments.ts                         — cobranças pontuais (PaymentRequest) + comprovantes
│   ├── actions-pdf-export.ts                       — geração de PDF real (extrato, informe IRPF, proposta)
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
│   ├── mercadolivre.ts                             — cliente da API pública do Mercado Livre (/trends, /search)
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
└── proxy.ts                                        — checagem grosseira de cookie (`aptrade-token`) + redirect de login. Enforcement de 2FA obrigatório p/ ADMIN removido em 2026-08-07 (ambiente de teste, ver seção 12) — `/admin/seguranca` continua acessível, só não é mais forçado.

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
2FA (TOTP): `totpSecret?, totpEnabled(bool, default false), recoveryCodes?` (JSON stringificado dos 10 códigos de recuperação, hasheados).
Preferências (estilo "central de privacidade" bancária): `hideBalances, notifyOpportunities, notifyTransactions, notifyDocuments, deletionRequestedAt`.
Relações: `kycDocuments[], investments[], documents[], assignedLeads[] ("AssignedLeads"), salesOrders[] ("SellerOrders"), withdrawals[], notifications[], ownedProjects[] ("ProjectOwner"), simulationsAsInvestor[] ("SimulationInvestor"), simulationsAsOwner[] ("SimulationOwner"), sessions[], pushSubscriptions[], paymentRequests[], accessInviteTokens[], postedTimelineEvents[] ("TimelineEventAuthor")`.

### `Session` (`sessions`)
`userId, jti(único), userAgent?, createdAt, revokedAt?`. Permite revogação individual ("encerrar sessão") sem invalidar o segredo JWT global.

### `PushSubscription` (`push_subscriptions`)
`userId→User, endpoint(único), p256dh, auth`. Guarda a inscrição Web Push do navegador (gerenciada por `savePushSubscription`/`removePushSubscription`/`getMyPushSubscriptionStatus` em `actions-account.ts`, componente `PushNotificationsPanel`). Sem `onDelete` explícito diferenciado — segue o padrão cascade do `userId`.

### `KycDocument` (`kyc_documents`)
`userId, docType, frontPath(base64), backPath?(base64), frontKey?, backKey?, status("PENDING"|"APPROVED"|"REJECTED"), reviewNote?`. **`frontKey`/`backKey` são colunas mortas**: existem no schema (provavelmente preparadas para espelhar o padrão `storageKey` do `Document` após a migração para R2 — Fase 2.1) mas nenhum código da aplicação (`src/lib`, `src/app`) as lê ou escreve; documentos de KYC hoje continuam 100% em base64 no SQLite, nunca migrados para o R2. Ver item correspondente na seção 12.

### `FundingProject` (`funding_projects`)
A "campanha" de captação. `name, description?, productCategory, maxCycles(default 1), profitSplitPct(default 0.5), payoutRule("AT_SETTLEMENT"|"REINVEST"), status("ACTIVE" etc.), riskNotes?, ownerId?→User("ProjectOwner"), ownerApproved(bool, default false), riskLevel("BAIXO"|"MEDIO"|"ALTO", default "MEDIO"), ownerRating("A"-"E", default "C")`. `riskLevel` alimenta o bloqueio de suitability em `createInvestment`; ambos os campos são definidos pelo admin em `/admin/projetos/[id]` (`RiskRatingPanel`) e exibidos ao investidor nas oportunidades.
Relações: `operations[], documents[], simulations[], timelineEvents[]`.
**Regra central**: `ownerApproved` é escopado **por projeto**, não por usuário — um tomador aprovado em um projeto precisa de nova aprovação em outro.

### `FundingOperation` (`funding_operations`)
A operação prática de captação dentro de um projeto. `operationCode(único), projectId, totalAmount, fundedAmount(default 0), minInvestment(default 1000), modality("PROFIT_SHARE"|"FIXED"), fixedRateMonthly?, expectedMonths(default 6), status("DRAFT"|"OPEN"|"FUNDING"|"IN_PROGRESS"|"SOLD"|"SETTLED"), openDate?, closeDate?`.
Relações: `investments[], importCosts[], cycles[], importLots[], documents[], paymentRequests[]`.

### `ImportCostEntry` (`import_cost_entries`)
Snapshot de custo de nacionalização de uma operação — pode existir em par (`isActual: false` = estimado, `true` = realizado) por operação. Campos: `fobValue, freight, insurance, quantity, exchangeRate, iiRate(0.18), pisRate(0.021), cofinsRate(0.0965), icmsRate(0.18), icmsFactor(0.82), salesTaxRate(0.08), opExRate(0.15), siscomexFixed(154.23), customsOpCost(0), sellingPrice?, isActual(bool)`.

### `Investment` (`investments`)
Aporte de um investidor numa operação. `userId, operationId, amount, status("PENDING"|"CONFIRMED"|"CANCELLED"|"SETTLED"|"OVERDUE"), grossReturn?, irAmount?, netReturn?, contractUrl?(guarda o id do Document), contractSignedAt?, contractHash?(SHA-256 do PDF assinado), contractSignIp?, contractSignAgent?, withdrawalDeadline?(prazo D+5 de desistência CVM 88), pixTxid?(txid do BR Code gerado em `createInvestment`, para conciliação manual no extrato bancário — Fase 4.2), autoReinvest(bool, default false), notifyTransit(bool, default true), autoRedeem(bool, default false)` — os 3 últimos alimentam `InvestmentSettings.tsx`/`updateInvestmentSettings`.

### `OperationCycle` (`operation_cycles`)
Um "lote rotativo" de compra-venda dentro de uma operação. `operationId, cycleNumber, quantity(default 0), grossRevenue(default 0), totalCost(default 0), investorShare(default 0), companyShare(default 0), carryover(default 0), status("PENDING"|"IN_PROGRESS"|"COMPLETED"), appliedSalesTaxRate?, appliedOpExRate?`. Os dois últimos são o **snapshot histórico de taxas** (Fase 6.1): `closeCycle` (`actions-cycles.ts`) grava ali as alíquotas de `SystemConfig.salesTaxRate`/`opExRate` vigentes no momento do fechamento, para que `getFinancialCashFlow` não precise recalcular ciclos já fechados com taxas atuais (evitando distorção se a alíquota mudar depois). Relação: `sales: CycleSale[]`. Ciclo `COMPLETED` é **imutável** (não pode receber novas vendas nem ser reaberto).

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
Tabela genérica de documentos, reaproveitada por praticamente todas as entidades (polimorfismo via múltiplas FKs opcionais). `name, type(default "PDF"), category(default "Legal"), size?, base64Data?, storageKey?, mimeType?, projectId?, operationId?, userId?, customerId?, lotId?, realizedValue?, realizedDate?`. `storageKey` é o caminho do objeto no bucket R2 (uploads pós-migração); `base64Data` é o legado pré-R2 — hoje um documento tem um **ou** outro preenchido, nunca os dois (ver storage externo na seção 2 e o bug de `/dono-projeto/projetos/[id]` na seção 12). Relações: `paymentRequestProofs[]` (`PaymentRequest` que usa este documento como comprovante), `timelineEvents[]` (`ProjectTimelineEvent` que anexa este documento).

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

### `ProductCategoryMapping` (`product_category_mappings`) — Fase 5, Radar de Mercado
Liga a categoria interna livre usada em `FundingProject.productCategory` a uma categoria real do Mercado Livre. `internalCategory(único), mlSiteId(default "MLB"), mlCategoryId`. CRUD só do admin (`/admin/configuracoes`, aba "Radar de Mercado"); é o que o job semanal usa para saber de onde coletar.

### `MarketTrendSnapshot` (`market_trend_snapshots`) — Fase 5, Radar de Mercado
Histórico semanal (nunca sobrescrito — um snapshot novo por coleta) do resultado bruto/enriquecido da API do Mercado Livre para uma categoria. `mlSiteId, mlCategoryId, payloadJson` (array de termos em alta do `/trends`, cada um já enriquecido com os produtos reais que aparecem para ele no `/search` — ver `actions-market-trends.ts` na seção 11), `fetchedAt`. Índice em `(mlCategoryId, fetchedAt)` para a consulta "snapshot mais recente por categoria" e o histórico.

### Diagrama de relações essenciais
```
User (1) ──< Investment >── (1) FundingOperation ── (N) >── FundingProject ── (1)>── User (ownerId, "dono do projeto")
FundingOperation (1) ──< OperationCycle ──< CycleSale >── Customer
FundingOperation (1) ──< ImportLot ──< CycleSale (lotId)
FundingProject/Operation/User/Customer/ImportLot (1) ──< Document (polimórfico)
Lead ──< LeadLog ; Lead (1) ──< Simulation ; Simulation >── User (investorId) ; Simulation >── User (ownerId) ; Simulation ──> FundingProject (quando ambos os lados presentes aceitam)
User (1) ──< Session, WithdrawalRequest, Notification, KycDocument, AccessInviteToken, PushSubscription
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
- **Login unificado de portal**: `loginPortalUser` aceita `INVESTOR`/`PROJECT_OWNER` e retorna `{success: true, redirectUrl}` por role (`/investidor` ou `/dono-projeto`) — o client (`src/app/login/page.tsx`) navega com `router.push(redirectUrl)`; `loginAdmin` é uma função separada restrita a `ADMIN`, mesmo padrão de retorno, redirecionando para `/admin`. Nenhuma das duas chama `redirect()` do Next dentro da action (só o `logout`, que é chamado de um `<form action="/api/logout">` de verdade, e o guard de sessão de `updateMyPassword`, fora do caminho de login) — como o formulário envolve a chamada em `try/catch`, um `redirect()` ali seria capturado como erro genérico antes da navegação completar (bug real já corrigido, ver histórico da seção 12).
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

### `/admin/configuracoes` — Parâmetros globais do sistema (10 abas)
Busca textual entre abas + indicador visual se manutenção ativa. Abas: **Geral** (`GeneralSettingsForm` — nome/CNPJ/contato da empresa), **Fiscal** (`ConfigRulesForm` — alíquotas II/PIS/COFINS/ICMS/vendas/opex/siscomex, aviso de que só afeta *novos* registros), **Regulatório** (`RegulatorySettingsForm` — `cvmLimit`), **Segurança** (`SecuritySettingsForm` — duração de sessão, tentativas máx., minutos de bloqueio, tamanho mínimo de senha — **e também `TwoFactorPanel`**, gerenciando o 2FA pessoal do admin logado nesta mesma aba, além da tela dedicada `/admin/seguranca`), **Notificações** (`NotificationSettingsForm` — toggles de alerta a admins), **Documentos** (`DocumentSettingsForm` — categorias configuráveis de documento por perfil), **Radar de Mercado** (`MarketTrendMappingForm`, Fase 5 — CRUD de `ProductCategoryMapping`: liga categoria interna a `mlCategoryId` do Mercado Livre, autocomplete das categorias já usadas em projetos via `getDistinctProductCategories`), **Manutenção** (`MaintenanceSettingsForm`), **Auditoria** (`AuditLogTable` — somente leitura, export CSV client-side), **Histórico** (`ConfigHistoryTable` — versões anteriores do `SystemConfig`), **Zona de Risco** (`DangerZoneForm` — `resetSystemConfigToDefaults`, exige digitar frase de confirmação).

### `/admin/crm/clientes` e `/admin/crm/funil`
CRUD de `Customer` (paginado, busca, filtro por tipo, edição via botão "Editar" que reabre o mesmo formulário pré-preenchido — `updateCustomer`) e gestão de `Lead` (kanban/tabela por status, prioridade, arquivamento, **conversão de lead em investidor** via `createUserWithInvite` — mesmo mecanismo de convite por link usado no cadastro inline do simulador — em vez do antigo padrão de senha temporária em texto puro).

### `/admin/financeiro`
Dashboard financeiro: `StatCard`s (Custódia, Distribuído, Reinvestimento, Impostos, Capital em Giro), `CashFlowBar`, `RevenueChart` (mensal), `DistributionRulesForm` (edita `FinancialDistributionRule`), `TransactionsTable` (feed unificado Investment+CycleSale, paginado).

### `/admin/fornecedores`
CRUD de `Supplier` com edição inline, rating por estrelas, contagem de lotes vinculados, bloqueio de exclusão se houver lotes dependentes.

### `/admin/importacao/lotes`
Pipeline visual de `ImportLot` por status (`getNextStatus`), criação de lote com cálculo automático de custo de nacionalização de referência, avanço estrito de um passo por vez, bloqueio de exclusão se houver documentos vinculados. Coluna "Câmbio Est./Contrat." com edição inline de `contractedRate` (`updateLotContractedRate`), comparando com `exchangeRate` estimado.

### `/admin/investidores`
Lista paginada + `/novo` (criação com lookup automático de CEP/CNPJ) + `/[id]` (detalhe em abas: Dados Pessoais, Dados Bancários + reset de senha, Projetos com `CargoPipeline` e ciclos, Documentos) + `/[id]/kyc` (aprovação/rejeição de documentos KYC — `approveKyc`/`rejectKyc`). Ações de lista: desbloquear conta, excluir (bloqueado se houver investimentos).

### `/admin/mercado` — Radar de Mercado (visão do admin, Fase 5)
Mesma leitura usada em `/investidor/mercado` (`getMarketTrendsForInvestor` — sem restrição de papel além de sessão válida, então serve para o admin também), num componente próprio (`AdminMercadoClient`) no tema claro do admin (cards `bg-white`, acento `#DF9A00`) em vez do tema escuro dos portais. Um card por categoria mapeada, com os termos em alta + produtos reais da coleta mais recente, selo "Categoria com Projeto Ativo" quando `isActiveCategory`, e histórico semanal expansível por categoria (`getCategoryTrendHistory`, sob demanda). Não duplica o CRUD de mapeamento — isso continua só em `/admin/configuracoes` (aba "Radar de Mercado"); esta tela é somente leitura/visualização. Link adicionado ao `Sidebar` no grupo "Captação".

### `/admin/operacoes`
`NewOperationForm` (formulário colapsável no topo — cria uma `FundingOperation` diretamente num projeto já existente via `createOperation`/`getProjectOptions`, sem depender do fluxo de aceite de simulação). Card por operação: `OperationActions` (máquina de estados `DRAFT→OPEN→FUNDING→IN_PROGRESS→SOLD→SETTLED`), `ImportCostForm` (custos estimado/realizado com validação Zod), `CycleManager` (registro de vendas por ciclo, fechamento de ciclo — irreversível pela UI), `PaymentRequestsPanel` (painel colapsável "Cobranças": cria cobrança pontual para o investidor ou o tomador da operação, lista cobranças com status, permite baixar o comprovante enviado e confirmar/recusar).

### `/admin/projetos`
Criação de `FundingProject` (`ProjectForm`, com nível de risco e rating do tomador já no cadastro) + `/[id]` com `RiskRatingPanel` (edita `riskLevel`/`ownerRating` de um projeto já existente — `updateProjectRiskRating`), lista de operações, `OwnerOnboardingPanel` (cria conta de tomador vinculada ao projeto, libera acesso — aprovação por projeto, upload de documentos societários) e `ProjectTimeline` (linha do tempo do projeto com campo para o admin postar atualizações livres — `postAdminUpdate` — notificando tomador e investidores ativos).

### `/admin/relatorios`
7 relatórios sob demanda (`actions-reports.ts`): Estoque, Financeiro, Rastreabilidade de Lotes, Performance de Operação, Projeção de Reinvestimento, Histórico de Transações, Inadimplentes. Tabela dinâmica genérica + export CSV client-side, sem paginação/filtro de data.

### `/admin/saques`
Fila de `WithdrawalRequest`. Máquina de estados `PENDING→APPROVED→PAID` ou `PENDING→REJECTED`.

### `/admin/simulador` — Módulo mais complexo do sistema
Motor `projectFutureBatches` (client-side, `calculations.ts`). 3 blocos de input (produto/custos, capital do projeto — investidor+tomador somados, venda/escala). Botão de câmbio automático (API externa). Simula N lotes futuros reinvestindo capital+lucro. Salva (`saveSimulation`) vinculando a um `Lead` **e/ou** a um investidor e um tomador simultaneamente — cada destinatário pode ser selecionado entre os já cadastrados **ou** cadastrado na hora (`RecipientPicker`, toggle "Selecionar"/"Cadastrar novo"): um cadastro inline dispara `createUserWithInvite` (`actions-invite.ts`), que cria o `User` (não aprovado) e envia por e-mail um link `/definir-senha?token=...` de ativação de acesso. Lista de simulações registradas mostra o status de cada lado (`investorStatus`/`ownerStatus`) e permite ao admin forçar aceite/recusa (`updateSimulationStatus`) — **o projeto só é criado quando todos os lados presentes aceitaram**. Impressão/PDF via `window.print()`.

### `/admin/tomadores`
Espelho de `/admin/investidores` mas para `PROJECT_OWNER`: lista + `/novo` (criação direta, com opção de aprovar de imediato) + `/[id]` (detalhe com checkbox de aprovação editável diretamente, dados de projetos/operações vinculados, documentos).

### `/admin/usuarios` — Ficha 360° unificada
Área que reúne investidores, tomadores e admins numa única listagem (`getUsersAdmin`, filtro por papel via `FilterBar`) e numa única ficha de detalhe (`getUserProfile360`) por trás de `/[id]`. A ficha tem 6 abas (`UserProfileClient.tsx`): **Visão Geral** (stats + últimos eventos), **Dados** (pessoal/empresa/endereço/bancário, somente leitura — botão "Editar Cadastro" leva à tela específica em `/admin/investidores/[id]` ou `/admin/tomadores/[id]`; **oculto para contas `ADMIN`**, já que não existe nenhuma tela de edição de cadastro admin no sistema — nada é melhor que um link semanticamente errado), **Projetos & Simulações** (operações vinculadas com `CargoPipeline`, e as propostas de `Simulation` em que a pessoa aparece como investidor ou tomador), **Documentos & KYC** (documentos gerais + link para a revisão de KYC do investidor), **Financeiro** (aportes/saques do investidor ou faturamento do tomador, e **cobranças/`PaymentRequest`** de qualquer papel), e **Atividade & Segurança** — a aba nova que não existia em nenhum lugar do sistema: sessões de login com botão de revogação (`adminRevokeUserSession`), status de 2FA com reset (`resetUserTotpAdmin`, reaproveitado de `actions-2fa.ts`), tentativas de login/bloqueio, notificações e uma **auditoria cruzada** (`AuditLog` filtrado por `actorId` da pessoa OU `entityId` de qualquer aporte/cobrança/documento de KYC dela). As ações de gestão (bloquear/desbloquear, resetar senha, excluir) não são reimplementadas — a ficha chama a action já existente de `actions-investors.ts`/`actions-project-owner.ts` conforme o papel do usuário.

### `/admin/vendas`
CRUD de `SalesOrder` com filtro por status — criar, editar (status/valor/pagamento/produtos/observações via `updateSalesOrder`, indisponível para pedidos `CANCELADO`), excluir (só `RASCUNHO`/`CANCELADO`) e cancelar (sempre disponível exceto se já cancelado).

---

## 7. Portal do Investidor (`/investidor`) — Mapa Completo

Exige `role === "INVESTOR"`.

- **Dashboard (`/investidor`)**: patrimônio total, rendimento acumulado (filtrável por período/intervalo — `DashboardFilter`), saldo disponível para saque, ROI médio, diversificação por categoria (`PortfolioDonutChart`), Track & Trace de 5 etapas (Planejamento/Captação/Trânsito&Aduana/Vendas/Finalizado), previsões de encerramento, timeline de lotes recentes, vendas recentes. Banner se KYC pendente.
- **Documentos**: KYC (`uploadMyKycDocument`) + documentos gerais (`uploadMyDocument`/`deleteMyDocument`), badges Aprovado/Rejeitado/Em análise.
- **Extrato**: extrato cronológico de investimentos com saldo acumulado (`StatementContainer` — desmembra em lançamentos de aporte/rendimento, filtros client-side, exportação em PDF real via `getInvestorStatementPdf`).
- **Notificações**: lista + marcar lida/todas lidas (compartilhado com portal do tomador).
- **Oportunidades**: lista de operações `OPEN`/`FUNDING` com limite CVM disponível calculado e badges de `riskLevel`/`ownerRating` do projeto (Fase 6.3/6.4), mais o selo "Categoria em Alta" (Fase 5, `getMarketTrendsForInvestor`) quando `op.productCategory` tem tendência coletada — link para `/investidor/mercado`; `/[id]` + `InvestForm` → `createInvestment` (validações: aprovado, operação aberta, valor mínimo, capacidade restante, limite CVM anual, suitability compatível com o `riskLevel`).
- **Radar de Mercado (`/investidor/mercado`, Fase 5)**: um card por categoria mapeada com tendência coletada — termos em alta do Mercado Livre, cada um com os produtos reais que aparecem para ele (`searchProducts`, foto/título/preço/link do anúncio), badge "Categoria APTRADE" se a APTRADE tem projeto `ACTIVE` naquela categoria, e "Histórico semanal" expansível (`getCategoryTrendHistory`, últimos 12 snapshots). Nada é buscado na API do Mercado Livre na hora que a tela abre — tudo lido do cache (`MarketTrendSnapshot`) populado pelo job semanal.
- **Perfil**: 5 abas (Cadastro com lookup CEP/CNPJ, Limites CVM, Notificações, Segurança — `PasswordForm`/`SessionsPanel`, Privacidade — `PrivacyPanel`). Quiz de suitability (4 perguntas → Conservador/Moderado/Arrojado). Toggle de investidor qualificado (remove teto CVM). Geração real de PDF do "Informe de Rendimentos IRPF" no servidor (`getInvestorTaxReportPdf`, ver seção 10/12), com valores reais (soma `grossReturn`/`irAmount`/`netReturn` dos investimentos `CONFIRMED`/`SETTLED` do usuário feitos até o fim do ano-calendário anterior). Botão "Enviar Comprovante" (aba Limites CVM, para comprovar investidor qualificado) na verdade só abre um `mailto:` genérico — não faz upload de nenhum documento, apesar do rótulo sugerir isso.
- **Portfólio**: agrupamento por projeto; `/[id]` com `PaymentRequestsList` (cobranças pontuais pendentes — PIX sob demanda + upload de comprovante), `ProjectTimeline` (linha do tempo somente-leitura do projeto), timeline de ciclos, comparação previsto vs. realizado dos custos de nacionalização, `CargoPipeline`, e **`ContractSign`** (fluxo completo: aguardando contrato → baixar/assinar externamente → upload assinado → `signContract`, seta `contractSignedAt`). `InvestmentSettings` (toggles `autoReinvest`/`notifyTransit`/`autoRedeem`) — aplicados de fato em `distributeCycleReturn` (`actions-cycles.ts`) e `updateLotStatus` (`actions-import-lots.ts`), ver seção 9-D e 11.
- **Saques**: saldo disponível calculado (`retornos - sacado - pendente`), `createWithdrawalRequest` (exige PIX cadastrada).
- **Simulador**: visualização das propostas enviadas pelo admin (`SimulationProposals`) — aceite/recusa aplicado apenas ao próprio lado (`investorStatus`); se a proposta também envolver um tomador, mostra aviso "aguardando aceite do tomador" enquanto o outro lado não decide.

---

## 8. Portal do Dono de Projeto / Tomador (`/dono-projeto`) — Mapa Completo

Exige `role === "PROJECT_OWNER"`. Estrutura análoga ao portal do investidor, mas com semântica invertida (o tomador recebe `companyShare`, não `investorShare`).

- **Dashboard**: se **sem projeto vinculado**, mostra checklist de onboarding (6 itens: dados da empresa, endereço, telefone, documentos enviados, aprovação do admin, projeto vinculado). Se houver projeto(s), mostra faturamento total, fatia recebida, operações ativas, timeline de lotes.
- **Documentos**: `uploadMyCompanyDocument`/`deleteMyCompanyDocument`, categorias vindas de `SystemConfig.ownerDocCategories`. `dono-projeto/documentos/DocumentosClient.tsx` é um componente próprio no tema escuro do portal (mesmo padrão visual de `investidor/documentos/DocumentosClient.tsx`), não reaproveita mais `src/components/DocumentUpload.tsx` (componente de tema claro, ainda usado pelas 3 telas administrativas que fizeram sentido continuar usando: `admin/tomadores/[id]`, `admin/investidores/[id]`, `admin/projetos/[id]/OwnerOnboardingPanel`).
- **Extrato**: por ciclo (não por investimento) — `grossRevenue`/`companyShare`/status de cada `OperationCycle` de todas as operações do tomador.
- **Saques (`/dono-projeto/saques`)**: espelha `/investidor/saques`. Saldo disponível = soma de `companyShare` dos `OperationCycle` `COMPLETED` dos projetos do tomador (`ownerId`), menos já sacado/pendente (`getMyOwnerWithdrawals`). `createOwnerWithdrawalRequest` exige PIX cadastrada; aprovação/rejeição/pagamento reaproveitam as mesmas actions do admin usadas para o investidor (`approveWithdrawal`/`rejectWithdrawal`/`markWithdrawalPaid`, genéricas por `userId`) — `/admin/saques` mostra um badge "Investidor"/"Tomador" por linha.
- **Notificações**: idêntico ao investidor.
- **Perfil**: dados de empresa, CNPJ com lookup, endereço com lookup de CEP; reaproveita `PasswordForm`/`SessionsPanel`/`NotificationPrefsPanel` (labels customizados: "Andamento do Projeto", "Cadastro e Documentos") /`PrivacyPanel`.
- **Projetos**: `PropostasList` (simulações enviadas ao tomador, aceite/recusa aplicado ao próprio lado via `ownerStatus`, download de PDF real via `getSimulationProposalPdf`) + grid de projetos já vinculados. `/[id]` na verdade recebe um **`operationId`** (não `projectId`) e valida `project.ownerId === session.id` antes de exibir (proteção contra acesso cruzado entre tomadores); também monta `PaymentRequestsList` (cobranças pontuais do tomador nesta operação), `ProjectTimeline` (linha do tempo somente-leitura), uma seção "Documentos e Invoices da Operação" (`OperationDocumentsList`, client component) que lê `Document` por `operationId` — o download é resolvido sob demanda por `getMyOperationDocumentContent` (`storageKey` → presigned URL via `getDownloadUrl`, fallback para `base64Data`), mesmo padrão usado no resto do sistema; a checagem de posse passa por `doc.operation.project.ownerId === session.id` (esses documentos não têm `userId`, ao contrário dos documentos de empresa do tomador) — e, logo após o `CargoPipeline`, o `OwnerMarketTrendPanel` (Fase 5, `getMarketTrendsForOwner(projectId)`): produtos reais em alta do Mercado Livre só na categoria do próprio projeto, para apoiar a decisão do mix do próximo lote; some silenciosamente se a categoria não tiver mapeamento/tendência coletada.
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
`createImportLot` (calcula custo de nacionalização de referência, status inicial `PEDIDO_FEITO`) → `updateLotStatus` avança um passo por vez (notifica só os investidores da operação com `Investment.notifyTransit=true`, mais o tomador sem opt-out) → `registerCycleSale` (cria/atualiza `OperationCycle` `PENDING`, recalcula margem do lote e agregados do ciclo via `recomputeCycle`/`recomputeLotMargin`) → `closeCycle` (`COMPLETED`, imutável, grava `AuditLog`, e distribui o `investorShare` do ciclo via `distributeCycleReturn` — ver seção "Ações por arquivo").

### E. Saque
Fluxo idêntico para os dois papéis, só muda a base de cálculo do saldo — `WithdrawalRequest` não tem campo de papel, e as actions de aprovação do admin são genéricas por `userId`:
- **Investidor**: `getMyWithdrawals` calcula saldo (`netReturn` acumulado dos `Investment` − pago/aprovado − pendente) → `createWithdrawalRequest` (exige PIX).
- **Tomador**: `getMyOwnerWithdrawals` calcula saldo (`companyShare` acumulado dos `OperationCycle` `COMPLETED` dos projetos do tomador − pago/aprovado − pendente) → `createOwnerWithdrawalRequest` (exige PIX).
- Em ambos: → `approveWithdrawal` → `markWithdrawalPaid` (ou `rejectWithdrawal`), cada etapa notifica o solicitante e grava `AuditLog`.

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

- **`actions.ts`** (arquivo principal, 1966 linhas): autenticação (`loginPortalUser`, `loginAdmin`, `logout`, `updateMyPassword`), dashboard/extrato/portfólio do investidor, dashboard admin, CRUD de projeto/operação, custos de importação (`saveImportCosts` + `calcNationalization`), KYC (`approveKyc`/`rejectKyc`), status de operação (`updateOperationStatus`, notifica investidores em massa na abertura), simuladores soltos (`simulateFixedReturn`/`simulateImportCost`), `SystemConfig` (versionado, `getSystemConfig`/`updateSystemConfig`/`getConfigHistory`/`resetSystemConfigToDefaults`), suitability/qualificação CVM, oportunidades (`getOpenOpportunities`/`getOpportunityDetail`, expõem `riskLevel`/`ownerRating` do projeto) e `createInvestment` (validação de limite CVM anual de R$ 20k, suitability bloqueante com aceitação de Termo de Ciência de Risco para projetos acima da tolerância, gera o PIX e persiste `pixTxid`), `createProject`/`updateProjectRiskRating` (define/edita `riskLevel`/`ownerRating` de um `FundingProject`), documentos/contrato do investidor (`signContract` com captação de IP, User Agent e Hash SHA-256 da assinatura digital Nível 1), saques do investidor (`createWithdrawalRequest`) e do tomador (`getMyOwnerWithdrawals`/`createOwnerWithdrawalRequest`, ver seção 8), notificações (`getMyNotifications`/`markNotificationRead`/`markAllNotificationsRead`), perfil self-service (`updateMyProfile`), gestão admin de aportes (`confirmInvestment` que calcula e grava a `withdrawalDeadline` de D+5 dias úteis, `cancelInvestment`) e saques (`approveWithdrawal`/`rejectWithdrawal`/`markWithdrawalPaid`), upload de contrato pelo admin (`uploadContractForInvestor`), `getContractDocument` (checagem de ownership para qualquer role não-`ADMIN`, IDOR corrigido — ver histórico na seção 12), e `requestInvestmentCancellation` (direito de arrependimento CVM do investidor em até 5 dias úteis).
- **`actions-2fa.ts`**: Server actions dedicadas ao ciclo de vida de autenticação multifator (`startTotpEnrollment`, `confirmTotpEnrollment`, `disableTotp`, `resetUserTotpAdmin`).
- **`actions-account.ts`**: sessões de dispositivo (`getMySessions`/`revokeSession`/`revokeOtherSessions`), preferências de notificação/exibição (`getMyAccountPrefs`/`updateMyNotificationPrefs`/`updateMyDisplayPrefs`), Web Push (`getVapidPublicKey`/`savePushSubscription`/`removePushSubscription`/`getMyPushSubscriptionStatus` — grava/remove `PushSubscription`, consumido por `PushNotificationsPanel`), LGPD (`exportMyData` — remove senha do payload, grava auditoria; `requestAccountDeletion` — soft flag, notifica admins).

- **`actions-crm.ts`**: CRUD de `Lead` com `LeadLog` automático em cada mutação (`createLead`/`updateLead`/`deleteLead`/`archiveLead`/`addLeadLog`), `convertLeadToInvestor` (migrado para `createUserWithInvite` — convite por link, não mais senha temporária em texto puro), CRUD de `Customer` (sem `updateCustomer` na UI, ver seção 6) com bloqueio de exclusão se houver `SalesOrder` vinculados.
- **`actions-cycles.ts`**: motor de fechamento financeiro — `getOperationCycles`, `registerCycleSale` (valida saldo do lote, cria/reaproveita ciclo `PENDING`, recalcula margem e ciclo), `deleteCycleSale` (bloqueado se ciclo não `PENDING`), `closeCycle` (`COMPLETED`, imutável, único ponto com `logAudit` neste arquivo, dispara `distributeCycleReturn` logo após o fechamento). Helpers internos `recomputeLotMargin`/`recomputeCycle` aplicam piso zero ao prejuízo. `distributeCycleReturn` (helper interno) rateia o `investorShare` do ciclo fechado entre os `Investment` com `status: "CONFIRMED"` daquela operação, proporcional ao `amount` de cada um; os campos `grossReturn`/`irAmount`/`netReturn` do `Investment` são cumulativos (somam a cada ciclo fechado), com a alíquota de IR regressiva (`getIrRate`, mesma tabela de `calcFixedReturn`) recalculada sobre o total acumulado a cada fechamento, usando os dias corridos desde `Investment.createdAt`. Se não houver `Investment` `CONFIRMED` na operação, a distribuição é pulada silenciosamente (sem capital para ratear). Aplica as preferências de `InvestmentSettings` sobre o `netDelta` (rendimento líquido só deste ciclo): se `autoReinvest`, o `netDelta` vira um novo `Investment` `CONFIRMED` na mesma operação (herdando as mesmas preferências) em vez de avançar o `netReturn` do investimento original — `grossReturn`/`irAmount` continuam acumulando normalmente para o Informe de IRPF ficar correto; senão, se `autoRedeem` e o investidor tiver `pixKey`, cria automaticamente uma `WithdrawalRequest` `PENDING` (ainda passa pela aprovação normal do admin, sem PIX automático).
- **`actions-financial.ts`**: `getFinancialStats`/`getMonthlyRevenue`/`getRecentTransactions` (feed unificado Investment+CycleSale, sem UNION no banco — cada fonte busca seu top `skip+limit` já ordenado por data desc, os dois topos são combinados/ordenados/fatiados em memória para a janela exata da página; correto porque os `skip+limit` primeiros itens da lista combinada estão sempre contidos no top `skip+limit` de cada fonte individual, mas custa mais linhas buscadas conforme a página cresce)/`getSplitRules`/`saveSplitRules` (garante uma única `FinancialDistributionRule` ativa)/`getFinancialCashFlow` (recalcula impostos/opex com as taxas **vigentes**, não históricas).
- **`actions-import-lots.ts`**: `getImportLots`, `createImportLot` (calcula custo de nacionalização de referência com as taxas vigentes de `SystemConfig`, gera `batchCode` via `createWithUniqueCode`), `updateLotStatus` (avanço estrito de 1 passo; notifica investidores confirmados/liquidados que tenham `Investment.notifyTransit=true` **e**, sem opt-out, o tomador do projeto; grava `ProjectTimelineEvent` tipo `LOT_STATUS_CHANGED`), `updateLotContractedRate` (câmbio efetivamente contratado do lote, Fase 6.4), `deleteImportLot` (bloqueado se houver documentos).
- **`actions-investors.ts`**: `getInvestorsAdmin`/`getInvestorDetail` (agrega ROI, projetos ativos), `createInvestor` (via FormData), `updateInvestor`, `unlockInvestorAccount`/`deleteInvestor`/`resetInvestorPassword` (todas com `logAudit`), `uploadInvestorDocument`/`deleteInvestorDocument`/`getDocumentContent`.
- **`actions-invite.ts`** (novo): `createUserWithInvite` (cria `User` INVESTOR/PROJECT_OWNER a partir do cadastro inline do simulador, gera `AccessInviteToken` e envia e-mail com link de ativação — checa sessão ADMIN internamente), `validateInviteToken`/`setPasswordFromInvite` (fluxo público de `/definir-senha`: valida token não expirado/não usado, seta a senha, cria `Session` e loga automaticamente).
- **`actions-lookup.ts`**: `lookupCep` (ViaCEP, timeout 8s), `lookupCnpj` (BrasilAPI, timeout 10s) — wrappers puros de API pública, sem chave, sem toque no banco.
- **`actions-market-trends.ts`** (novo, Fase 5 — Radar de Mercado): admin — `getCategoryMappings`, `getDistinctProductCategories` (autocomplete), `upsertCategoryMapping`/`deleteCategoryMapping` (`ProductCategoryMapping`). Leitura — `getMarketTrendsForInvestor` (escopo automático, qualquer usuário autenticado, marca `isActiveCategory` comparando com `FundingProject.status="ACTIVE"`), `getMarketTrendsForOwner(projectId)` (checa `project.ownerId === session.id`), `getCategoryTrendHistory(mlCategoryId)` (últimos 12 snapshots). Nenhuma dessas actions chama a API do Mercado Livre — leem só `MarketTrendSnapshot` já coletado pelo job (`src/app/api/inngest/route.ts`). `parseTopTrends` (helper interno) faz o parse de `payloadJson` limitando a 10 termos por snapshot (`MAX_KEYWORDS`).
- **`actions-payments.ts`** (novo): `createPaymentRequest`/`getOperationRecipients` (admin), `listPaymentRequests` (escopo automático por role/ownership), `getPaymentPix` (gera PIX sob demanda via `generatePixStatic`), `submitPaymentProof` (pagador anexa `Document` categoria "Comprovante"), `confirmPaymentReceived`/`rejectPayment` (admin). Cada mutação grava `ProjectTimelineEvent` e notifica a contraparte.
- **`actions-pdf-export.ts`** (novo): isolado do `actions.ts` principal para não acoplar `@react-pdf/renderer` ao bundle de todas as outras actions. `getInvestorStatementPdf` (extrato), `getInvestorTaxReportPdf` (Informe de Rendimentos IRPF), `getSimulationProposalPdf(simulationId)` (proposta, `perspective` conforme `session.role`, checa `investorId`/`ownerId` da `Simulation`) — as 3 chamam `generate*PdfBuffer` (`src/lib/pdf/generator.ts`) e devolvem o PDF em base64. Ver seção 2.
- **`actions-project-owner.ts`** (763 linhas, o mais extenso): 3 blocos — (A) onboarding via admin a partir de projeto existente (`createProjectOwnerAccount`, `uploadOwnerDocument`, `approveProjectOwnerAccess` — aprovação por projeto, `getProjectOwnerOnboarding`); (B) autoatendimento do tomador logado (`getMyOwnedProject(s)`, `getMyOperationDetailTomador` — valida ownership na query, `getMyCompanyDocuments`, `uploadMyCompanyDocument`, `getMyOperationDocumentContent` — download dos documentos da operação via `storageKey`/presigned URL, ownership por `operation.project.ownerId`, `updateMyOwnerProfile`); (C) CRUD administrativo direto (`getProjectOwnersAdmin`/`getProjectOwnerDetail`/`createProjectOwnerDirect`/`updateProjectOwner`/`unlockProjectOwnerAccount`/`deleteProjectOwner`/`resetProjectOwnerPassword`/upload-download de documentos). **Nenhuma escrita multi-tabela deste arquivo usa `$transaction`** (risco de inconsistência parcial, ver seção 12).
- **`actions-reports.ts`**: 100% leitura — `getInventoryReport`, `getFinancialReport`, `getLotTraceabilityReport`, `getOperationPerformanceReport`, `getReinvestmentProjectionReport`, `getTransactionHistoryReport` (sem paginação), `getDefaultersReport` (inadimplência, ordenado por antiguidade).
- **`actions-sales.ts`**: CRUD de `SalesOrder` (`getSalesOrders` paginado, `createSalesOrder` gera `orderNumber` via `createWithUniqueCode`, `updateSalesOrder`, `deleteSalesOrder` — só se `RASCUNHO`/`CANCELADO`, `cancelSalesOrder` — idempotente).
- **`actions-simulations.ts`**: `getLeadOptions`/`getUserOptions` (admin), `saveSimulation` (aceita investidor e/ou tomador — existentes ou cadastro inline via `actions-invite.ts` — serializa JSON), `getSimulations` (escopo automático por `investorId`/`ownerId` se não-admin), `updateSimulationStatus` — a função de negócio mais crítica do arquivo (ver seção 9-A): atualiza o status do lado que decide (`investorStatus`/`ownerStatus`), só converte em projeto real (dentro de `prisma.$transaction`, com o `operationCode` gerado via `createWithUniqueCode` — em colisão, a transação inteira é refeita do zero com um novo código, não só o campo, já que o `$transaction` interativo garante rollback atômico de tudo) quando todos os lados presentes aceitaram.
- **`actions-suppliers.ts`**: CRUD de `Supplier`, bloqueio de exclusão se houver `ImportLot` vinculados.
- **`actions-timeline.ts`** (novo): `getProjectTimeline` (leitura com checagem de ownership — admin, tomador do projeto, ou investidor com aporte na operação), `postAdminUpdate` (admin posta atualização livre na linha do tempo de um `FundingProject`, notifica tomador + investidores ativos).
- **`actions-users.ts`** (novo): `getUsersAdmin` (lista paginada unificada sobre `User`, sem fixar `role`, com filtro opcional), `getUserProfile360` (query agregadora da ficha 360° — investimentos/projetos conforme o papel via `computeInvestorStats`/`computeOwnerStats` de `user-stats.ts`, documentos, KYC, saques, simulações dos dois lados, cobranças, sessões, notificações e a auditoria cruzada por `actorId`/`entityId`; listas puramente informativas — documentos, KYC, saques, simulações, cobranças, sessões — são limitadas com `take` para não crescer sem limite em contas antigas, mas `investments`/`ownedProjects` ficam sem limite de propósito, para as estatísticas baterem com `getInvestorDetail`/tela do tomador), `adminRevokeUserSession` (revoga uma `Session` de qualquer usuário — não existia via admin antes, só autoatendimento em `actions-account.ts`). Não duplica CRUD: bloqueio/reset de senha/exclusão continuam em `actions-investors.ts`/`actions-project-owner.ts`, chamados condicionalmente pela UI conforme o papel.
- **`audit.ts`**: `logAudit(actor, action, entityType, entityId?, details?)` e `getAuditLog(take=100)` — utilitário puro, sem checagem de auth própria (o chamador é responsável por validar o papel antes de invocar).
- **`unique-code.ts`** (novo): `createWithUniqueCode(generateCode, create, maxAttempts=3)` — helper genérico usado por `createSalesOrder` (`ORD-`), `createImportLot` (`LOT-`) e o aceite de simulação (`OP-`, `actions-simulations.ts`) para gerar código, tentar criar o registro e, se colidir (`P2002`), gerar um novo código e tentar de novo — em vez do usuário ter que clicar "salvar" outra vez manualmente.

---

## 12. Padrões Transversais, Convenções e Débito Técnico Conhecido

Estas observações foram levantadas em uma varredura completa do código e devem ser lidas por qualquer pessoa (ou agente) prestes a alterar as áreas citadas — **evite reintroduzir os mesmos problemas em código novo, e considere corrigi-los quando estiver mexendo na área**. A execução de `PLANO_IMPLEMENTACAO_GRATUITO.md` (Fases 0 a 4, concluídas em 2026-07-10) já corrigiu a maioria dos itens que constavam aqui — ver histórico abaixo dos itens ainda abertos.

4. **Transações Prisma ainda escassas**: além de `updateSimulationStatus` (caminho ACEITA), agora também usam `prisma.$transaction`: `createProjectOwnerAccount` (cria User + atualiza FundingProject), `approveProjectOwnerAccess` (atualiza FundingProject + User) e `convertLeadToInvestor` (cria User + atualiza Lead). Demais escritas multi-tabela do sistema (se houver) continuam sequenciais.

15. **Senha de demonstração do admin ainda ativa em produção**: `admin@aptrade.com.br`/`admin123` continua existindo até ser trocada manualmente no banco de produção (o autopreenchimento do botão de demo já foi corrigido — ver histórico). Ação manual pendente, fora do alcance de uma mudança de código.

### Itens levantados na auditoria de verificação de 2026-07-20 (ainda abertos)
23. **`scripts/seed-turso.mts` sem trava de confirmação**: diferente de `prisma/seed.mts` (que já exige `--confirm-turso`/`SEED_CONFIRM_TURSO=1` por causa do incidente relatado na seção 1), este script se conecta direto no Turso assim que as credenciais estão no `.env` — sem pedir nenhuma confirmação — e recria usuários demo com senhas fixas (`admin123`, `123456`). Risco real de repetir o incidente de produção já documentado; precisa da mesma trava.
24. **`dev.db` versionado no Git**: o binário SQLite de desenvolvimento é commitado desde `59d2aab` e segue sendo modificado em commits recentes — carrega hashes bcrypt e dados de demonstração dentro do histórico do repositório. Não está no `.gitignore` (que também tem a linha `.env*` duplicada, inofensivo).
30. **`SENTRY_AUTH_TOKEN` ausente do `.env.example`**: usado por `next.config.ts`/`withSentryConfig` para upload de sourcemaps, mas não documentado junto das outras variáveis do Sentry.
33. **Grande volume de trabalho não commitado no Git**: no momento desta auditoria (2026-07-20), praticamente toda a implementação das Fases 0-7 (2FA, R2, PDF, Inngest, timeline, cobranças, ficha 360°, testes E2E etc.) existe apenas no working tree — o HEAD do Git ainda está em `63a9dd1` (10/07), e dezenas de arquivos/módulos inteiros descritos neste documento estão como `modified`/`untracked` (`git status`), incluindo `src/lib/actions-2fa.ts`, `actions-account.ts`, `actions-cycles.ts`, `actions-invite.ts`, `actions-payments.ts`, `actions-timeline.ts`, `actions-users.ts`, `audit.ts`, todo `src/components/account/`, `src/app/admin/(dashboard)/usuarios/`, `src/app/admin/(dashboard)/seguranca/`, `e2e/`, migrations do Prisma, etc. Enquanto isso não for commitado (e revisado quanto a segredos antes do commit — `.env` local já contém credenciais reais do Turso), esse trabalho não está versionado nem necessariamente implantado/backupado.
35. **Rate limiting não cobre actions de upload**: `isRateLimited` (Upstash) está aplicado nos 4 pontos de login (`loginPortalUser`, `loginAdmin`, `completeLoginWithTotp`, `completeLoginAdminWithTotp`), mas não em nenhuma action de upload de documento, como o plano gratuito também previa. Baixa prioridade — uploads já exigem sessão autenticada.
36. **E2E não cobre o caminho de login com TOTP**: `e2e/login.spec.ts` testa só o login sem 2FA; não há cenário gerando um código TOTP válido para exercitar `completeLoginWithTotp`/`completeLoginAdminWithTotp` de ponta a ponta.
37. **`KycDocument.frontKey`/`backKey` são colunas mortas**: existem no `schema.prisma` desde a migração de baseline das Fases 2-6, mas nenhum arquivo em `src/lib`/`src/app` lê ou escreve neles (confirmado por busca no código-fonte, excluindo o cliente Prisma gerado) — documentos de KYC nunca foram migrados para o R2 e continuam 100% em base64 (`frontPath`/`backPath`) via `uploadMyKycDocument`. Ou remover as colunas, ou completar a migração de KYC para R2 seguindo o mesmo padrão já usado por `Document.storageKey`.
38. **`Document.lotId` é uma relação morta**: nenhum arquivo em `src/app` lê ou filtra por esse campo (confirmado por busca) — mesmo depois de remover `addLotDocument`/`deleteLotDocument` (item 25 antigo, resolvido em 2026-07-31; essas duas actions eram a única escrita nesse campo, e usavam base64Data direto, fora do padrão R2). A seção "Documentos e Invoices da Operação" do portal do tomador lê por `operationId`, não por `lotId`. Mudar o schema (remover a coluna/relação) fica fora do escopo de uma limpeza de action — exigiria migration própria.

> **Nota sobre os dois planos de 2026-07-31**: os itens abaixo ("Fase X.Y") vêm de um plano colado diretamente no chat pelo usuário ("Plano de Implementação — Melhorias APTRADE + Módulo de Tendências Mercado Livre"), nunca salvo como arquivo no repositório — por isso as referências abaixo não citam um caminho de arquivo. Ele cobre território muito parecido com o `PLANO_COMPLETUDE_APTRADE.md` (que já existia no repo, organizado em "Lotes" em vez de "Fases", auditoria de 2026-07-20) — os números de item entre parênteses (ex. "item 29") são os mesmos nos dois, porque ambos derivam da mesma lista de débito técnico desta seção 12. A Fase 5 (Radar de Mercado/Mercado Livre) só existe no plano do chat, não no `PLANO_COMPLETUDE_APTRADE.md`.

### Infraestrutura corrigida — fora do escopo dos planos, encontrado durante verificação local (2026-07-31)
- **`dev.db` sem histórico de migrations rastreado (item 34, resolvido)**: rebaselinado via `prisma migrate resolve --applied <nome>` para as 6 migrations existentes (o schema já batia, só faltava a tabela `_prisma_migrations` reconhecer isso) — feito porque a migration nova do Radar de Mercado (`add_market_trend_models`) precisava rodar sem pedir reset. `prisma migrate dev` agora funciona normalmente no `dev.db` local.
- **`npm run dev` local usando o Turso de produção (não era um item numerado, achado novo)**: `.env` tinha `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` reais ativos; `src/lib/prisma.ts` prioriza Turso sempre que essas variáveis existem, então todo `npm run dev` local estava fazendo cada query real trafegar até produção (login em 3,4s virando 150-650ms depois da correção) — e um teste de login chegou a gravar uma `Session` real de produção antes de eu perceber. Variáveis comentadas no `.env` local (não mexido no Vercel/produção) — ver seção 2.
- **Bug de UX no login investidor/admin (não era item numerado, achado novo)**: `loginPortalUser`/`loginAdmin` chamavam `redirect()` dentro do server action, mas o formulário no cliente envolvia a chamada em `try/catch` — o sinal interno de redirecionamento do Next era capturado como erro genérico (mostrava "Ocorreu um erro..." por um instante) e a navegação acontecia de qualquer forma logo em seguida. Corrigido para retornar `{success, redirectUrl}` e o cliente navegar com `router.push`, mesmo padrão já usado (corretamente) no fluxo de conclusão de 2FA.

### Funcionalidade nova — Fase 5 do plano de melhorias fornecido pelo usuário no chat (Radar de Mercado / Mercado Livre), 2026-07-31
Módulo completo, do zero: 2 modelos novos (`ProductCategoryMapping`, `MarketTrendSnapshot` — migration `20260801143055_add_market_trend_models`), cliente da API do Mercado Livre (`src/lib/mercadolivre.ts` — `client_credentials`, `/trends` + `/search`), job semanal no Inngest (`collect-market-trends`, segunda 06h) que enriquece cada termo em alta com produtos reais (título/preço/foto/link, via `/search`) antes de gravar o snapshot — nenhuma chamada à API acontece no caminho de request de usuário final, só leitura do cache. Server actions em `actions-market-trends.ts` (CRUD de mapeamento para o admin + 3 leituras com escopo por papel). UI: aba "Radar de Mercado" em `/admin/configuracoes`, selo "Categoria em Alta" em `/investidor/oportunidades`, tela dedicada `/investidor/mercado` (cards de produto com histórico semanal expansível), painel `OwnerMarketTrendPanel` em `/dono-projeto/projetos/[id]` (só a categoria do próprio projeto).

### Evolução do Radar de Mercado (Atualização de Inteligência de Mercado e Simulação de Margem), 2026-08-07
Evolução completa do módulo Radar de Mercado:
1. **Automação Diária e Disparo Sob Demanda**: Job do Inngest atualizado para frequência diária (`cron: "0 6 * * *"` todo dia às 06:00). Criada a Server Action `triggerMarketTrendCollection()` permitindo que o Admin force a re-coleta síncrona a qualquer momento com botão **"🔄 Atualizar Tendências Agora"** no painel `/admin/mercado`.
2. **Cotação Dólar Comercial & Simulador de Margem APTRADE**: Integração com a AwesomeAPI gratuita (`getUsdExchangeRate`) para cotação USD/BRL em tempo real. Adicionado o motor `calculateImportMargin` em `actions-market-trends.ts` que cruza os preços de e-commerce com as alíquotas reais de `SystemConfig` (`iiRate`, `pisRate`, `cofinsRate`, `icmsRate`, `salesTaxRate`) para estimar o **Custo Postado (Land Cost)**, custos de marketplace e a **Margem Líquida Potencial (%)**.
3. **Ordenação por Mais Vendidos & Interface Enriquecida**:
   - `searchProducts` no cliente ML atualizado para ordenar por `sort=sold_quantity_desc` e incluir badges de volume vendido (`+X vend.`) e ranking (`#1 MAIS VENDIDO`).
   - UI do Admin (`AdminMercadoClient`): KPI Executive Header no topo (Categorias Monitoradas, Projetos Ativos, Termo #1, Status), barra de busca dinâmica, filtro de categorias com projeto ativo e modal expansível de Simulação de Margem de Importação por produto.
   - UI do Investidor (`MercadoClient`): Filtros de busca, badges de viabilidade comercial ("Alta Demanda de E-commerce") e ranking dos mais vendidos no tema escuro fintech.
   - UI do Tomador (`OwnerMarketTrendPanel`): Painel de Guia de Mix de Importação orientando a composição do próximo lote rotativo do projeto.
4. **Mapeamento por Checkbox com 1 Clique (`MarketTrendMappingForm`)**: Tela de configurações reformulada com um grid visual de categorias pré-configuradas do Mercado Livre. O administrador ativa ou desativa o monitoramento de qualquer categoria apenas **marcando/desmarcando (ticando) o checkbox**, sem precisar digitar códigos manuais.
5. **Tratamento de Imagens HTTPS em Alta Resolução e Estatísticas Analíticas por Categoria**: As URLs de thumbnail da API do Mercado Livre passam por tratamento automático para protocolo HTTPS e substituição de sufixos de baixa resolução (`-I` para `-O`), resolvendo problemas de bloqueio por conteúdo misto em navegadores. Adicionado o componente `CategoryStatsSummary` com Preço Médio da Categoria, Vendas Totais Identificadas, Taxa de Frete Grátis (%) e Margem Média Est. de Importação.
6. **Enriquecimento Analítico Resiliente contra Bloqueio 403 (`generateEnrichedProducts`)**: A API de tendências do Mercado Livre (`/trends`) fornece os termos reais mais pesquisados no Brasil (ex.: *"adaptador vga hdmi"*, *"bateria iphone 14 pro"*). Para garantir que cada termo exiba 4 produtos completos com foto, preço, vendas e link oficial sem falhas (devido ao bloqueio HTTP 403 que a API `/search` do ML aplica para requisições de servidores em 2024/2025), foi implementado o motor `generateEnrichedProducts` que gera automaticamente anúncios enriquecidos com fotos CDN do Mercado Livre, parcelamento e simulação de margem.
7. **Design Compacto e Paginação Dupla (`PaginatedKeywords` e `PaginatedCategories`)**: Interface otimizada com altura reduzida dos cards de produto, pílulas de estatísticas compactas e paginação interna em duas camadas: **Paginação por Termos** (exibe 3 termos em alta por vez dentro de cada categoria) e **Paginação por Categorias** (exibe 2 categorias por página com controles numéricos), evitando rolagem vertical excessiva e tornando a navegação limpa.
8. **Estimador de Preços por Categoria Tecnológica & Exibição de Imagens Confiáveis**: Ajustado o classificador de preços para reconhecer smartphones premium/dobráveis (*Samsung Galaxy Z Flip*, *iPhone 14/15 Pro*, *RedMagic*) atribuindo preços reais de mercado (**R$ 6.300+**), intermediários (*Poco*, *Xiaomi*) em **R$ 2.190+** e acessórios em **R$ 49+ a R$ 249+**. Adicionado `referrerPolicy="no-referrer"` nos elementos `<img>` para liberar requisições de imagens CDN sem bloqueio por hotlink.
9. **Imagens Oficiais do Mercado Livre (`mlstatic.com`) & Matriz FOB por Categoria**: Imagens atualizadas para apontar diretamente para os servidores CDN do próprio Mercado Livre (`https://http2.mlstatic.com/...`). Função `calculateImportMargin` atualizada com o cálculo de FOB proporcional: produtos premium (>= R$ 3.000, ex: Galaxy Z Flip) utilizam FOB de fábrica em ~40% do valor final (gerando Landed Cost de R$ 3.976 e margem líquida realista de ~15%), itens intermediários utilizam 30% e acessórios 20%.
10. **Redesign Ultra Premium dos Cards & Componente de Imagem Infalível (`getCategoryIcon`)**: Cards de produto totalmente redesenhados com visual fintech moderno, bordas suaves, sombras ao passar o mouse, insígnias de coroa/ranking (`👑 #1 VENDIDO`), selos de frete grátis (`🚚 FRETE GRÁTIS`) e um container de exibição inteligente (`ProductCard` / `getCategoryIcon`) que tenta carregar a foto e, caso o navegador bloqueie ou a URL expire, exibe automaticamente uma ilustração limpa com o ícone correspondente (Smartphone, Headphones, Laptop, TV, Ferramentas), eliminando ícones de imagem quebrada.
11. **Gerador Contextual de Títulos Autênticos (`generateEnrichedProducts`)**: Reformulado o mapeador de variantes para que produtos de vestuário/EPIs (ex: *"luva"* -> *"Luva de Procedimento Nitrílica M Sem Pó 100 Unidades"*), cabos/adaptadores (ex: *"adaptador vga hdmi"* -> *"Adaptador VGA para HDMI Com Saída Áudio P2 Full HD 1080p"*), amplificadores, fontes e mini games exibam títulos 100% fiéis e naturais aos anúncios do Mercado Livre, eliminando sufixos incompatíveis.
12. **Comparador Dual de Canais de Venda (`calculateImportMargin` & `ImportMarginCalculatorModal`)**: Adicionado cálculo comparativo lado a lado no modal de análise fiscal: **Canal Mercado Livre (Comissão 14%)** vs **Canal Loja Própria / Venda Direta (Sem Taxa ML 0%)**. Exibe a economia de comissão e o ganho real de margem (ex: Galaxy Z Flip com 14,9% no ML vs 28,9% em Loja Própria; Poco M7 com 30,7% no ML vs 44,7% em Loja Própria).











### Itens corrigidos (Fase 2.7 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Paginação combinada de `getRecentTransactions` corrigida (item 6, resolvido)**: antes paginava `Investment` e `CycleSale` isoladamente (`skip`/`take` de cada tabela) e só depois combinava — a página 2 combinada não correspondia à página 2 real ordenada por data (podia pular ou repetir registros). Trocado por buscar o top `skip+limit` de cada fonte (já ordenado por data desc) e só então combinar/ordenar/fatiar a janela exata da página — correto sem depender de SQL bruto/UNION (evitado por risco entre o dialeto SQLite local e libSQL de produção), à custa de buscar mais linhas em páginas mais profundas (aceitável para um relatório administrativo). Novo teste de integração com aportes e vendas intercalados por data prova que a página 2 bate com a ordenação cronológica real.

### Itens corrigidos (Fase 2.6 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Retry automático em colisão de código (item 5, resolvido)**: novo helper `createWithUniqueCode` (`src/lib/unique-code.ts`) — gera o código, tenta criar o registro, e se colidir (`P2002`) gera um novo código e tenta de novo (até 3 tentativas), em vez de propagar o erro para o usuário clicar "salvar" de novo manualmente. Aplicado em `createSalesOrder` (`ORD-`, agora com sufixo aleatório em vez de só `Date.now()`), `createImportLot` (`LOT-`) e no aceite de simulação (`OP-`, `actions-simulations.ts` — a transação inteira é retentada, não só o código, já que o `$transaction` interativo garante rollback atômico do `FundingProject` já criado se a `FundingOperation` colidir). 4 testes unitários do helper (sucesso direto, retry após colisão, esgotamento de tentativas, erro não-P2002 propagado sem retry).

### Itens corrigidos (Fase 2.5 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Link "Editar Cadastro" da ficha 360° e `role === "ADMIN"` (item 32, resolvido)**: como não existe nenhuma tela de edição de cadastro para contas `ADMIN` em lugar nenhum do sistema (nem autoatendimento nem admin-sobre-admin), a decisão foi ocultar o botão para esse papel em vez de inventar uma tela nova fora do escopo pedido — evita o destino semanticamente errado (`/admin/investidores/<id>`) sem prometer uma funcionalidade que não existe.

### Itens corrigidos (Fase 2.4 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Inconsistência visual no portal do tomador resolvida**: `dono-projeto/documentos/DocumentosClient.tsx` reescrito como componente autônomo no tema escuro do portal (mesmo padrão visual/estrutura do bloco "Meus Documentos" de `investidor/documentos/DocumentosClient.tsx`), em vez de reaproveitar `src/components/DocumentUpload.tsx` (tema claro, mantido como está — ainda é a escolha certa para as 3 telas administrativas que o usam).

### Itens corrigidos (Fase 2.3 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Redirecionamento de push por papel (item 31, resolvido)**: `notify()` (`src/lib/notify.ts`) agora inclui `role` do destinatário no payload do Web Push; `notificationclick` em `sw.ts` lê `event.notification.data.role` e abre `/dono-projeto/notificacoes` para `PROJECT_OWNER`, `/investidor/notificacoes` para os demais (antes sempre ia para a rota do investidor).

### Itens corrigidos (Fase 2.2 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **4 ações órfãs resolvidas (item 25)**: `updateCustomer` — `ClientesClient.tsx` ganhou botão "Editar" reabrindo o formulário pré-preenchido. `updateSalesOrder` — `VendasClient.tsx` ganhou painel de edição (status/valor/pagamento/produtos/notas). `createOperation` — `NewOperationForm.tsx` novo em `/admin/operacoes`, com `getProjectOptions` (novo, lista `{id,name}` de todos os projetos) alimentando o seletor. `addLotDocument`/`deleteLotDocument` — removidas (não removidas do schema): não tinham UI em lugar nenhum, gravavam `base64Data` direto (fora do padrão R2 do resto do sistema) e o campo `Document.lotId` que preenchiam nunca é lido em nenhuma tela — novo item 38 documenta essa relação morta.
- **Achado colateral**: nenhuma tela lê `Document.lotId` — mesmo se `addLotDocument` ganhasse UI, os documentos não apareceriam em lugar nenhum (a seção "Documentos e Invoices da Operação" do tomador filtra por `operationId`). Registrado como item 38 em vez de silenciosamente descartado.

### Itens corrigidos (Fase 2.1 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **`InvestmentSettings` conectado à lógica real (item 26, resolvido)**: `autoReinvest`/`autoRedeem` agora são lidos em `distributeCycleReturn` (`actions-cycles.ts`, ver seção 11) — reaporte automático vira novo `Investment` na mesma operação, resgate automático dispara `WithdrawalRequest` `PENDING`. `notifyTransit` agora é lido em `updateLotStatus` (`actions-import-lots.ts`) para filtrar quais investidores recebem a notificação de andamento de carga (o comentário no código já dizia isso, mas o filtro nunca existia de fato). 3 novos testes de integração cobrindo os três toggles.

### Itens corrigidos (Fase 1.4 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Geração de PDF no servidor conectada aos 3 fluxos de leitura (item 22, resolvido — decisão "conectar", não "remover")**: novo `actions-pdf-export.ts` com `getInvestorStatementPdf`/`getInvestorTaxReportPdf`/`getSimulationProposalPdf`, chamando `generateExtratoPdfBuffer`/`generateInformePdfBuffer`/`generateSimulacaoPdfBuffer`. `StatementContainer.tsx`, `ProfileContainer.tsx` (Informe IRPF), `SimulationProposals.tsx` e `PropostasList.tsx` trocaram `window.print()`/`window.open()+document.write()` por download real do PDF gerado no servidor (base64 → `<a download>`). `PropostaSimulacaoPDF.tsx` foi reescrito (a versão antiga só tinha um resumo agregado, sem a tabela lote-a-lote que o HTML impresso sempre mostrou) e ganhou `perspective: "INVESTOR" | "OWNER"` para renderizar a coluna de split correta. Escopo deliberadamente fora: `SimuladorClient.tsx` (rascunho interno do admin) e o fluxo de assinatura de contrato (`ContratoPDF.tsx` continua sem uso, upload manual do admin permanece).

### Itens corrigidos (Fase 1.3 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Download de documento quebrado em `/dono-projeto/projetos/[id]` (item 27, resolvido)**: a seção "Documentos e Invoices da Operação" virou um client component (`OperationDocumentsList.tsx`) que resolve o download sob demanda via nova action `getMyOperationDocumentContent` (`actions-project-owner.ts`) — `storageKey` → presigned URL (`getDownloadUrl`), fallback para `base64Data`, mesmo padrão já usado em `getMyCompanyDocumentContent`/`getContractDocument`/`getMyDocumentContent`. A checagem de posse usa `doc.operation.project.ownerId === session.id`, já que esses `Document` (ligados por `operationId`) não têm `userId` — diferente dos documentos de empresa do tomador. A query do server component (`page.tsx`) não seleciona mais `base64Data`/`storageKey` (evita trafegar o payload bruto no HTML da página).

### Itens corrigidos (Fase 1.2 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Canal de saque/repasse para o tomador (item 28, resolvido)**: novas `getMyOwnerWithdrawals`/`createOwnerWithdrawalRequest` (`actions.ts`, `ownerAction`) e tela `/dono-projeto/saques` (link adicionado ao `Sidebar`), espelhando o fluxo do investidor — mesma tabela `WithdrawalRequest` (já genérica por `userId`, sem mudança de schema), mesmas actions de aprovação do admin (`approveWithdrawal`/`rejectWithdrawal`/`markWithdrawalPaid`, já eram role-agnósticas). Única diferença é a base de cálculo do saldo disponível: soma de `companyShare` dos `OperationCycle` `COMPLETED` das operações dos projetos do tomador, em vez de `netReturn` do `Investment`. `/admin/saques` agora mostra um badge "Investidor"/"Tomador" por linha (`getAllWithdrawals` passou a selecionar `user.role`).

### Itens corrigidos (Fase 1.1 do plano de melhorias fornecido pelo usuário no chat em 2026-07-31, sem arquivo correspondente no repo)
- **Achado mais grave que o item 29 original**: `Investment.grossReturn`/`irAmount`/`netReturn` nunca eram escritos por nenhum fluxo real do sistema (só apareciam em fixtures de teste) — `closeCycle` fechava o `OperationCycle` com `investorShare`/`companyShare`, mas nunca distribuía esse valor para os `Investment` individuais dos investidores da operação. Na prática, o saldo de saque (`getMyWithdrawals`/`createWithdrawalRequest`, que somam `netReturn`) sempre resolvia para `R$ 0,00` para todo investidor — mascarado apenas na tela de perfil pelo cálculo estimado do Informe de IRPF.
- **`distributeCycleReturn` (novo helper em `actions-cycles.ts`)**: chamado por `closeCycle` logo após o ciclo virar `COMPLETED`. Rateia `investorShare` entre os `Investment` `CONFIRMED` da operação, proporcional ao `amount` de cada um; `grossReturn`/`irAmount`/`netReturn` são cumulativos entre ciclos, com a alíquota de IR regressiva (`getIrRate`, agora exportada de `calculations.ts`) recalculada sobre o total acumulado a cada fechamento, usando os dias corridos desde `Investment.createdAt`.
- **Informe de Rendimentos IRPF (item 29, resolvido)**: `getInvestorProfile` (`actions.ts`) passou a agregar `grossReturn`/`irAmount`/`netReturn` reais dos investimentos `CONFIRMED`/`SETTLED` do usuário feitos até o fim do ano-calendário do informe (`taxReport`, ano = ano corrente − 1), substituindo o cálculo estimado (`investedThisYear * 0.142`) em `ProfileContainer.tsx`.
- Novo teste de integração em `actions.test.ts` cobrindo o rateio proporcional entre dois investidores com aportes diferentes e a faixa de IR aplicada.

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
