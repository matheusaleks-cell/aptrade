# PLANO DE COMPLETUDE — APTRADE Funding
## Correções, integrações, melhorias de configuração e segurança

> Objetivo: levar a plataforma de "funcionalmente avançada com pontas soltas" para "100% integrada, com todas as partes se conversando". Baseado na auditoria de 2026-07-20 registrada no `CONTEXTO_PROJETO.md` (seção 12).
>
> Regras de execução:
> 1. Executar **um lote por vez**, na ordem. Cada lote termina com `npx tsc --noEmit`, `npm test`, `npm run test:e2e` e `npm run build` passando limpos.
> 2. Atualizar o `CONTEXTO_PROJETO.md` na mesma tarefa de cada mudança (regra da seção 13 do próprio documento).
> 3. Nenhum lote deve tocar código fora do seu escopo.

---

# LOTE 0 — EMERGENCIAL (antes de qualquer código novo)

Estes itens não são melhorias — são riscos ativos. Nada de novo deve ser construído em cima de trabalho não versionado.

### 0.1 Commitar o trabalho das Fases 0–7 (item 33)
- Rodar `git status` e revisar TODOS os arquivos modificados/untracked **procurando segredos** antes do commit: em especial confirmar que `.env` (com credenciais reais do Turso) e `.local-storage/` estão no `.gitignore` e não entram no staging.
- Commitar em commits temáticos (2FA, R2, timeline/cobranças, ficha 360°, E2E, migrations) — não um commit gigante único —, para o histórico ser auditável.
- Fazer push para o remoto. Enquanto isso não acontecer, um disco corrompido apaga semanas de trabalho.

### 0.2 Remover `dev.db` do versionamento (item 24)
- `git rm --cached dev.db` + adicionar `*.db` / `dev.db` / `e2e.db` ao `.gitignore` (e corrigir a linha `.env*` duplicada).
- Como o histórico já contém hashes bcrypt de contas demo, considerar (opcional, mais invasivo) reescrever o histórico com `git filter-repo` — se o repositório ainda for privado e de um só dev, aceitável apenas remover do HEAD e trocar as senhas demo.

### 0.3 Trava de confirmação em `scripts/seed-turso.mts` (item 23)
- Replicar exatamente o mecanismo já usado em `prisma/seed.mts`: exigir `--confirm-turso` ou `SEED_CONFIRM_TURSO=1`, abortar com `exit(1)` caso contrário. O incidente de produção da seção 1 já mostrou que esse risco é real, não teórico.

### 0.4 Trocar a senha demo do admin em produção (item 15)
- Trocar manualmente `admin@aptrade.com.br`/`admin123` no Turso (ou desativar a conta e criar admin real com 2FA). Registrar no `CONTEXTO_PROJETO.md` quando feito.

### 0.5 Documentar `SENTRY_AUTH_TOKEN` no `.env.example` (item 30)
- Uma linha. Fazer junto com o commit do 0.1.

---

# LOTE 1 — FAZER AS PARTES SE CONVERSAREM (integrações incompletas)

Este é o coração do pedido: funcionalidades que existem mas não estão conectadas.

### 1.1 Decidir e conectar o pipeline de PDF (item 22)
**Recomendação: conectar, não remover** — o gerador server-side resolve de uma vez o item 29 (informe fiscal falso) e melhora extrato/proposta/contrato.
- `generateExtratoPdfBuffer` → botão de exportação do `StatementContainer` passa a chamar uma server action que gera o PDF real e devolve via presigned URL do R2 (ou stream base64 para download imediato), substituindo `window.print()`.
- `generateSimulacaoPdfBuffer` → mesma troca em `SimuladorClient` (admin), `SimulationProposals` (investidor) e `PropostasList` (tomador).
- `generateContratoPdfBuffer` → gerar automaticamente o contrato-rascunho quando o admin confirmar o aporte (`confirmInvestment`), pré-preenchido com dados do investidor/operação — o admin ainda pode substituir pelo PDF final via `uploadContractForInvestor`, mas deixa de partir do zero.
- `generateInformePdfBuffer` → ver 1.2 (depende da correção do cálculo).

### 1.2 Informe de Rendimentos com valores REAIS (item 29)
- Substituir a estimativa (`investedThisYear * 0.142` / R$ 2.840 fixo) por agregação real: somar `netReturn`, `grossReturn` e `irAmount` dos `Investment` com `status: SETTLED` do usuário no ano-calendário, mais rendimentos distribuídos por ciclos fechados.
- Servir via `generateInformePdfBuffer` (pipeline do 1.1) com os campos exigidos num informe: CPF/CNPJ do beneficiário, CNPJ da fonte pagadora (de `SystemConfig.companyCnpj`), discriminação por operação.
- Enquanto os dados reais não cobrirem todos os casos, exibir aviso "documento auxiliar, não substitui informe oficial" — melhor que número inventado.

### 1.3 Dar efeito funcional ao `InvestmentSettings` (item 26)
Cada toggle passa a ser lido por quem deveria:
- **`notifyTransit`**: em `updateLotStatus` (`actions-import-lots.ts`), filtrar os investidores notificados por `investment.notifyTransit === true` (hoje notifica todos incondicionalmente).
- **`autoReinvest`**: em `closeCycle` (`actions-cycles.ts`), quando o ciclo fecha com `investorShare > 0` e a operação tem próximo ciclo previsto (`cycleNumber < project.maxCycles`), registrar o valor como reinvestido (carryover do investidor) em vez de somar ao saldo sacável — e notificar o investidor do reinvestimento automático.
- **`autoRedeem`**: no fechamento do ÚLTIMO ciclo (`cycleNumber === maxCycles`) ou quando a operação vira `SETTLED`, criar automaticamente uma `WithdrawalRequest` com o saldo do investidor (se PIX cadastrada; senão, notificar pedindo cadastro).
- Cobrir os 3 comportamentos com testes de integração em `src/lib/__tests__/actions.test.ts`.

### 1.4 Corrigir download em `/dono-projeto/projetos/[id]` (item 27)
- Na seção "Documentos e Invoices da Operação", trocar a condição `doc.base64Data` pelo mesmo padrão dos demais pontos do sistema: resolver `storageKey` → presigned URL (com fallback para `base64Data` em documentos legados). Reaproveitar o helper já existente em `storage.ts` em vez de duplicar lógica.

### 1.5 Resolver as ações órfãs (item 25)
Para cada uma, decidir "conectar" ou "remover" — não deixar em limbo:
- **`updateCustomer`** → CONECTAR: adicionar botão/modal "Editar" no `ClientesClient.tsx` (a action já existe e está migrada pro safe-action).
- **`updateSalesOrder`** → CONECTAR: edição de pedido em `VendasClient.tsx` restrita a status `RASCUNHO`/`PENDENTE` (pedido `PAGO` imutável, como ciclo fechado).
- **`addLotDocument`/`deleteLotDocument`** → CONECTAR: aba/painel de documentos no detalhe do lote em `/admin/importacao/lotes` (invoices, packing list, BL — documentos que uma operação de importação real produz e hoje não têm onde morar).
- **`createOperation`** → DECISÃO DE PRODUTO: se a via única de criação de operação é o aceite de simulação (fluxo 9-A), remover a action e registrar a decisão no `CONTEXTO_PROJETO.md`; se o admin precisa poder criar operação manual (ex: renovação de projeto existente sem nova simulação), criar a UI em `/admin/projetos/[id]`. Recomendação: manter só a via da simulação (funil único = dado consistente) e remover.

### 1.6 Canal de repasse para o Tomador (item 28)
O tomador acumula `companyShare` e não tem como recebê-lo pela plataforma — o espelho do fluxo de saque do investidor:
- Generalizar `WithdrawalRequest` para aceitar `PROJECT_OWNER` (o modelo já é por `userId`; a restrição é só na action).
- Criar `createOwnerWithdrawalRequest` (ou parametrizar a existente por role) com cálculo de saldo específico: `companyShare` acumulado de ciclos `COMPLETED` das operações dos projetos do tomador − sacado/pendente.
- Nova página `/dono-projeto/saques` espelhando `/investidor/saques` (mesmos componentes, dados diferentes).
- A fila `/admin/saques` passa a mostrar o papel do solicitante (badge Investidor/Tomador).
- Se a decisão de produto for "repasse é manual/externo", registrar explicitamente no `CONTEXTO_PROJETO.md` e criar ao menos uma visualização de "saldo a receber" no dashboard do tomador — hoje ele nem vê quanto tem acumulado de forma consolidada.

### 1.7 Correções pequenas de rota/navegação (itens 31 e 32)
- **`notificationclick` do SW**: incluir a role (ou a URL de destino) no payload do push em `notify.ts`, e o listener em `sw.ts` usa `event.notification.data.url` em vez do hardcoded `/investidor/notificacoes`.
- **"Editar Cadastro" da ficha 360°**: tratar `role === "ADMIN"` — esconder o botão (admins não têm tela de edição própria) ou apontar para a própria ficha, registrando a limitação.

---

# LOTE 2 — CONFIGURAÇÕES DE USUÁRIO (investidor e tomador)

Lacunas de "opções de configuração" identificadas comparando os dois portais entre si e com o padrão de apps financeiros.

### 2.1 Paridade entre os portais (o tomador é o mais defasado)
| Configuração | Investidor | Tomador | Ação |
|---|---|---|---|
| 2FA TOTP | ✅ | ❌ (só admin e investidor têm) | Adicionar `TwoFactorPanel` ao perfil do tomador — ele acessa dados financeiros do próprio negócio, merece o mesmo nível |
| Push notifications opt-in | ✅ | ✅ | ok |
| Sessões/dispositivos | ✅ | ✅ | ok |
| Privacidade/LGPD (export/deleção) | ✅ | ✅ (via `PrivacyPanel` compartilhado) | ok |
| Preferência de idioma/fuso | ❌ | ❌ | Baixa prioridade — registrar como backlog, não implementar agora |
| Tema claro/escuro | ❌ | ❌ | Backlog (o shell é dark-only por design) |

### 2.2 Novas opções para o Investidor (aba Notificações do perfil)
Hoje: `notifyOpportunities, notifyTransactions, notifyDocuments` (booleanos globais). Adicionar:
- **Granularidade por canal**: para cada categoria, escolher In-app / E-mail / Push (hoje é tudo-ou-nada por categoria; `notify.ts` já separa os canais internamente — expor isso). Modelagem: trocar os 3 booleanos por um JSON `notificationMatrix` no `User` (ou tabela `NotificationPreference`), com migração dos valores atuais.
- **Resumo semanal por e-mail** (opt-in): digest com evolução do patrimônio e eventos da semana — o Inngest já tem cron diário rodando; adicionar função semanal que compila e envia via Resend.
- **Alerta de prazo**: notificação automática N dias antes do fim da janela de desistência D+5 e antes de `dueDate` de `PaymentRequest` pendente (mais um job Inngest simples).

### 2.3 Novas opções para o Tomador (perfil)
- **2FA** (item 2.1).
- **Contato financeiro secundário**: campo para e-mail adicional que recebe cópia de cobranças/comprovantes (comum em PJ — o financeiro não é quem loga).
- **Preferências de notificação com os labels que já existem** ("Andamento do Projeto", "Cadastro e Documentos") ganhando também a matriz por canal do 2.2.
- **Dados de recebimento**: hoje o `User` tem campos bancários/PIX mas o perfil do tomador não os expõe para edição (só o do investidor via aba Cadastro) — necessário para o Lote 1.6 (repasse) funcionar.

### 2.4 Ficha 360° — refletir as novas opções
- A aba "Atividade & Segurança" de `/admin/usuarios/[id]` passa a exibir o status de 2FA do tomador (hoje só faz sentido pra investidor/admin) e as novas preferências, mantendo o padrão de não duplicar CRUD.

---

# LOTE 3 — ROBUSTEZ (débitos técnicos estruturais)

### 3.1 Transações Prisma nas escritas multi-tabela restantes (item 4)
- Varrer `actions-project-owner.ts` (o documento aponta que nenhuma escrita multi-tabela dele usa `$transaction`) e envolver: criação de tomador+documentos, aprovação de acesso (já feita), uploads que criam `Document`+`Notification`.
- Mesmo pente-fino em `actions-payments.ts` (cobrança + timeline + notificação devem ser atômicos) e `closeCycle` (ciclo + snapshot de taxas + auditoria).

### 3.2 Geração de códigos com retry (item 5)
- Criar helper único `generateUniqueCode(prefix, generator, maxRetries=3)` que tenta, captura `P2002` e regenera — substituir nos 3 pontos (`ORD-`, `LOT-`, `OP-`).

### 3.3 Paginação do feed financeiro (item 6)
- `getRecentTransactions`: em vez de paginar `Investment` e `CycleSale` separadamente e unir em memória, usar `$queryRaw` com `UNION ALL` + `ORDER BY` + `LIMIT/OFFSET` no SQL (SQLite e libSQL suportam), garantindo consistência de página. Alternativa menos invasiva: cursor por timestamp único.

### 3.4 Zod nas actions de autoatendimento restantes
- As ~15 actions do portal do tomador deliberadamente fora dos Lotes 3-4 anteriores: migrar para `authAction`/builder próprio com schema Zod — completa a padronização e elimina a última área de validação manual.

---

# LOTE 4 — SEGURANÇA (hardening + ferramentas contínuas)

O projeto já tem uma base boa (2FA, rate limit, lockout, sessões revogáveis, presigned URLs, safe-actions, auditoria). O que falta é **verificação contínua automatizada** e algumas camadas de defesa.

### 4.1 Pipeline DevSecOps no CI (GitHub Actions) — ferramentas e repositórios

| Camada | Ferramenta | Repositório | O que pega no seu caso |
|---|---|---|---|
| Segredos no código | **Gitleaks** | https://github.com/gitleaks/gitleaks | Credenciais Turso/R2/Resend/VAPID commitadas por acidente — risco real dado o item 33 |
| SAST (análise estática) | **Semgrep** | https://github.com/semgrep/semgrep | Regras prontas para Next.js/React/TypeScript: injeção, XSS, uso inseguro de `dangerouslySetInnerHTML`, JWT mal validado |
| SAST nativo GitHub | **CodeQL** | https://github.com/github/codeql-action | Complementa o Semgrep; grátis para repositório público, incluso no GitHub Advanced Security para privado |
| Dependências vulneráveis | **Trivy** | https://github.com/aquasecurity/trivy | Escaneia `package-lock.json` contra CVEs; também audita o Dockerfile se houver |
| Dependências (nativo) | **Dependabot** | (nativo do GitHub — habilitar em Settings → Security) | PRs automáticos de atualização; atenção especial a `jsonwebtoken`, `bcryptjs`, `@react-pdf/renderer` |
| DAST (app rodando) | **OWASP ZAP** | https://github.com/zaproxy/zaproxy | Scan ativo contra o build local/staging: XSS, headers ausentes, cookies inseguros, auth quebrada |
| DAST direcionado (CVEs) | **Nuclei** | https://github.com/projectdiscovery/nuclei | Templates de vulnerabilidades conhecidas; complementa o ZAP (ZAP explora, Nuclei verifica CVEs específicas) |

Implementação sugerida no `.github/workflows/ci.yml` existente:
- Job `security` rodando Gitleaks + Semgrep + Trivy em todo push/PR (rápidos, sem app rodando).
- Job semanal (schedule) com ZAP Baseline Scan (https://github.com/zaproxy/action-baseline — GitHub Action oficial) contra um `next start` efêmero com o banco E2E descartável — o scan passivo é seguro; deixar o scan ativo para execução manual em staging.

### 4.2 Hardening da aplicação (código)
- **Security headers**: adicionar no `next.config.ts` (via `headers()`) os cabeçalhos: `Content-Security-Policy` (começar em modo `report-only` para não quebrar Recharts/inline styles do Tailwind), `X-Frame-Options: DENY` (a plataforma nunca deve rodar em iframe — anti-clickjacking, crítico para app financeiro), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima.
- **CSRF em Server Actions**: o Next.js já protege actions com verificação de origin — validar que `NEXT_PUBLIC_APP_URL` e os allowed origins estão coerentes em produção.
- **Rate limiting além do login**: hoje só o login tem rate limit (Upstash). Estender para as actions públicas de `/definir-senha` (`validateInviteToken`/`setPasswordFromInvite` — alvo natural de brute-force de tokens) e para `createWithdrawalRequest`/`submitPaymentProof` (anti-abuso).
- **Sanitização de upload**: `uploadContractForInvestor` e uploads de comprovante aceitam PDF por extensão/mimeType declarado — validar magic bytes reais do arquivo (os primeiros bytes `%PDF`) no servidor antes de subir ao R2, e limitar content-type servido pela presigned URL.
- **Expiração de `AccessInviteToken` usado**: confirmar que tokens usados (`usedAt`) e expirados são rejeitados E que existe limpeza periódica (job Inngest) — tokens antigos no banco são superfície desnecessária.
- **Auditoria de leituras sensíveis**: `logAudit` cobre mutações; adicionar registro em leituras críticas — export LGPD já tem; incluir download de contrato e de documento KYC por admin (quem viu o quê).

### 4.3 Verificação pontual (rodar 1x agora, e a cada release)
- `npm audit --production` + revisão manual das advisories.
- ZAP full scan manual contra staging (nunca produção com scan ativo).
- Teste manual de IDOR nas rotas novas (ficha 360°, timeline, cobranças) — o histórico do projeto mostra que IDOR já apareceu 2x (`getOperationDetail`, `getContractDocument`); toda rota nova com `[id]` merece o teste: logar como usuário A e tentar o recurso do usuário B.

---

# LOTE 5 — QUALIDADE CONTÍNUA (fechar o ciclo)

- **Cobertura de testes dos fluxos novos**: os E2E cobrem 5 fluxos; adicionar: fluxo pós-simulação completo (aceite dos dois lados → projeto criado), cobrança pontual (criar → PIX → comprovante → confirmar), e o fluxo de repasse do tomador quando o Lote 1.6 existir.
- **Teste E2E de responsividade**: o Playwright suporta emulação de viewport — adicionar um spec que valida os breakpoints móveis principais (bottom nav visível/sidebar oculta em 390px) para a regressão de responsividade nunca voltar silenciosamente.
- **Health check**: criar `app/api/health/route.ts` (`GET`, responde `{status, db}` testando `prisma.$queryRaw`SELECT 1``) — pré-requisito de deploy e de uptime monitoring futuro.
- **Documentação viva**: manter a regra da seção 13; ao concluir cada lote deste plano, remover os itens correspondentes da seção 12 do `CONTEXTO_PROJETO.md`.

---

# ORDEM DE EXECUÇÃO E DEPENDÊNCIAS

```
LOTE 0 (emergencial, ~1 sessão)  ── bloqueia tudo: nada novo sobre trabalho não versionado
   │
LOTE 1 (integrações, 3-5 sessões) ── 1.1 → 1.2 (PDF antes do informe real)
   │                                 1.6 depende de 2.3 (dados bancários do tomador) → executar 2.3 antes de 1.6
LOTE 2 (configurações, 2-3 sessões)
   │
LOTE 3 (robustez, 2 sessões)
   │
LOTE 4 (segurança, 2-3 sessões)   ── 4.1 pode começar em paralelo ao Lote 1 (é só CI, não toca o app)
   │
LOTE 5 (qualidade, contínuo)
```

# CRITÉRIO DE "100% COMPLETO"

A plataforma será considerada completa quando:
1. Nenhuma função exportada sem chamador (zero ações órfãs — conectadas ou removidas).
2. Nenhum toggle/preferência persistido sem efeito funcional.
3. Nenhum documento listado sem download funcional.
4. Nenhum valor exibido ao usuário que seja estimativa disfarçada de dado real.
5. Todo papel de usuário tem o ciclo financeiro completo (aportar/operar → acompanhar → receber).
6. Paridade de segurança entre os 3 papéis (2FA disponível para todos).
7. CI com camada de segurança automatizada (segredos + SAST + dependências) verde.
8. `CONTEXTO_PROJETO.md` seção 12 sem itens abertos (ou apenas itens explicitamente aceitos como decisão de produto).
