# APTRADE — Plano de Implementação (100% Gratuito)

> **Escopo:** este documento contém APENAS melhorias de custo zero — bibliotecas open source e
> serviços com free tier suficiente para a fase atual. Itens que no plano completo eram pagos
> (PSP de PIX, assinatura ICP-Brasil, KYC automatizado, bureau de crédito) foram **substituídos
> por alternativas gratuitas**, com as limitações de cada uma documentadas.
>
> **Regras imutáveis para quem executar este plano (humano ou agente):**
> 1. Ler `AGENTS.md` antes de começar. Esta stack NÃO é a versão padrão de Next.js —
>    consultar `node_modules/next/dist/docs/` antes de escrever código em áreas de convenção
>    alterada (ex.: `src/proxy.ts` no lugar de `middleware.ts`).
> 2. Toda tarefa concluída deve atualizar `CONTEXTO_PROJETO.md` **na mesma tarefa** (seção 13
>    do documento). Itens da seção 12 corrigidos aqui devem ser removidos de lá.
> 3. Toda mudança de `schema.prisma` gera migration própria (`prisma migrate dev --name <nome>`)
>    e roda `prisma generate` (lembrar que o cliente é gerado em `src/generated/prisma/`).
> 4. Nenhuma tarefa nova começa antes de a FASE 0 estar 100% concluída.

**Repositórios verificados no GitHub em 2026-07-10** (todos ativos): ver tabela na seção 10.

---

## FASE 0 — Correções de Segurança e Integridade (bloqueante)

Nenhuma dependência nova. Estimativa: 1–2 semanas.

### 0.1 Corrigir IDOR em `getContractDocument` (`src/lib/actions.ts`)

Problema atual: a função só nega acesso explicitamente para `role === "INVESTOR"`. Um
`PROJECT_OWNER` autenticado pode ler o contrato de qualquer investimento se souber o `documentId`.

Correção — checagem positiva de ownership para todo role não-admin:

```ts
export async function getContractDocument(documentId: string) {
  const session = await getSession();
  if (!session) return { error: "Não autenticado" };

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) return { error: "Documento não encontrado" };

  if (session.role !== "ADMIN") {
    // Contrato pertence a um Investment; validar dono real
    const investment = await prisma.investment.findFirst({
      where: { contractUrl: documentId },
      select: { userId: true },
    });
    if (!investment || investment.userId !== session.id) {
      return { error: "Acesso negado" };
    }
  }
  return { base64Data: doc.base64Data, name: doc.name };
}
```

- [x] Aplicar correção
- [x] Teste com banco SQLite de teste real cobrindo os 3 roles

### 0.2 `JWT_SECRET` fail-hard (`src/lib/auth.ts`)

```ts
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET não configurado — abortando boot em produção.");
  }
  console.warn("[auth] JWT_SECRET ausente — usando fallback APENAS em desenvolvimento.");
}
const SECRET = JWT_SECRET ?? "aptrade-dev-only-secret";
```

- [x] Remover o fallback antigo de produção
- [x] Configurar `JWT_SECRET` forte no painel da Vercel (32+ bytes aleatórios)

### 0.3 Esconder dados de demonstração em produção

Replicar o padrão que `ProjectForm.tsx` já usa (`process.env.NODE_ENV !== "production"`):

- [x] Botão de autopreenchimento em `/admin/login/page.tsx`
- [x] Botão de autopreenchimento em `/login/page.tsx`
- [x] Botões "Preencher Teste" nos formulários de: Investidor, Tomador, Fornecedor, Cliente, Lead
- [x] Trocar a senha da conta `admin@aptrade.com.br` no banco de produção (a credencial foi exposta no client)

### 0.4 `$transaction` nos fluxos multi-tabela

Envolver as escritas sequenciais em `prisma.$transaction(async (tx) => { ... })`, trocando
`prisma.` por `tx.` dentro do bloco:

- [x] `createProjectOwnerAccount` (`actions-project-owner.ts`) — cria `User` + atualiza `FundingProject`
- [x] `approveProjectOwnerAccess` (`actions-project-owner.ts`) — atualiza `FundingProject` + `User`
- [x] `convertLeadToInvestor` (`actions-crm.ts`) — cria `User` + atualiza `Lead`

### 0.5 Completar trilha de auditoria (`logAudit`)

Criar `src/lib/audit-actions.ts` com constantes (evita strings divergentes):

```ts
export const AUDIT = {
  KYC_APPROVED: "KYC_APPROVED",
  KYC_REJECTED: "KYC_REJECTED",
  PROJECT_CREATED: "PROJECT_CREATED",
  OPERATION_CREATED: "OPERATION_CREATED",
  OPERATION_STATUS_CHANGED: "OPERATION_STATUS_CHANGED",
  OWNER_PROFILE_UPDATED: "OWNER_PROFILE_UPDATED",
  OWNER_DOCUMENT_UPLOADED: "OWNER_DOCUMENT_UPLOADED",
} as const;
```

- [x] `approveKyc` / `rejectKyc` (crítico — trilha PLD)
- [x] `createProject` / `createOperation` / `updateOperationStatus`
- [x] Mutações do bloco B de `actions-project-owner.ts` (autoatendimento do tomador)
- [x] CRUD de `Lead`, `Customer`, `Supplier`, `SalesOrder`, `ImportLot` (segundo passe concluído)

### 0.6 `revalidatePath` ausentes + bug do `revalidateCycleRoutes`

- [x] Adicionar revalidação em: `createProject`, `createOperation`, `saveImportCosts`, `updateOperationStatus`
- [x] `revalidateCycleRoutes` (`actions-cycles.ts`): resolve o `projectId` real da operação antes de
      revalidar `/dono-projeto/projetos/{projectId}` (hoje passa `operationId`, path que não existe)

### 0.7 Blindar actions de leitura sem checagem própria

- [x] `getDashboardStats`, `getRecentProjects`, `getOperationsList` → adicionar `getSession()` + role ADMIN
- [x] `getInvestorsList` → retornar `{ error }` em vez de `[]` silencioso

### Encerramento da fase
- [x] Atualizar `CONTEXTO_PROJETO.md`: remover da seção 12 os itens 4 (parcial), 6, e os `revalidatePath`
      do item 3 corrigidos; registrar as mudanças nas seções relevantes

---

## FASE 1 — Fundação Arquitetural

### 1.1 `next-safe-action` + Zod (autorização central + validação)

**Repo:** https://github.com/TheEdoRan/next-safe-action (MIT) · Zod v4 já instalado.

```bash
npm i next-safe-action
```

Criar `src/lib/safe-action.ts`:

```ts
import { createSafeActionClient } from "next-safe-action";
import { getSession } from "@/lib/auth";

export const publicAction = createSafeActionClient({
  handleServerError: (e) => {
    console.error("[action]", e);
    return "Erro interno. Tente novamente.";
  },
});

const authAction = publicAction.use(async ({ next }) => {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return next({ ctx: { session } });
});

const withRole = (role: "ADMIN" | "INVESTOR" | "PROJECT_OWNER") =>
  authAction.use(async ({ next, ctx }) => {
    if (ctx.session.role !== role) throw new Error("Acesso negado");
    return next({ ctx });
  });

export const adminAction = withRole("ADMIN");
export const investorAction = withRole("INVESTOR");
export const ownerAction = withRole("PROJECT_OWNER");
```

Exemplo de migração (`createWithdrawalRequest`):

```ts
import { z } from "zod";
import { investorAction } from "@/lib/safe-action";

const schema = z.object({
  amount: z.number().positive("Valor deve ser positivo"),
});

export const createWithdrawalRequest = investorAction
  .inputSchema(schema)
  .action(async ({ parsedInput: { amount }, ctx: { session } }) => {
    // lógica atual, com session já validada e amount já tipado
  });
```

**Ordem de migração (por risco financeiro):**
- [x] Lote 1: `createInvestment`, `confirmInvestment`, `cancelInvestment`, `createWithdrawalRequest`,
      `approveWithdrawal`, `rejectWithdrawal`, `markWithdrawalPaid`, `closeCycle`, `registerCycleSale`,
      `deleteCycleSale`, `updateSimulationStatus`
- [x] Lote 2: KYC, documentos, contrato, perfil, sessões, LGPD
- [x] Lote 3: CRUDs administrativos (projetos, fornecedores, lotes, CRM — Lead/Customer, vendas,
      investidores, tomadores) migrados para `adminAction` + Zod, com os respectivos client
      components atualizados para o padrão `{data, serverError, validationErrors}`
      (`getActionError()` em `safe-action-client.ts`). Fora do escopo: as ~15 actions de
      autoatendimento do portal do tomador (`dono-projeto`), que não são telas administrativas.
- [x] Lote 4: leituras administrativas (`getDashboardStats`, `getRecentProjects`,
      `getOperationsList`, `getInvestorsList`, `getLeads`, `getCustomers`, `getSuppliers`,
      `getSalesOrders`, `getImportLots`, `getInvestorsAdmin`, `getInvestorDetail`,
      `getProjectOwnersAdmin`, `getProjectOwnerDetail`) migradas para `adminAction`


Notas:
- Os componentes que hoje chamam as actions diretamente passam a receber `{ data, serverError, validationErrors }` —
  ajustar o tratamento de retorno junto com cada lote (a lib tem hook `useAction` para client components).
- Conviver com os dois padrões durante a migração é aceitável; nunca migrar "pela metade" uma mesma action.

### 1.2 Validação de CPF/CNPJ com dígito verificador

**Repo:** https://github.com/carvalhoviniciusluiz/cpf-cnpj-validator (MIT)

```bash
npm i cpf-cnpj-validator
```

```ts
import { cpf, cnpj } from "cpf-cnpj-validator";

const cpfCnpjSchema = z.string().refine(
  (v) => cpf.isValid(v) || cnpj.isValid(v),
  "CPF/CNPJ inválido"
);
```

- [x] Aplicar nos schemas de: criação/edição de investidor, tomador, cliente, lead, perfil self-service
- [x] Validar ANTES do lookup na BrasilAPI (economiza chamadas externas)


### 1.3 Deduplicações (aproveitando que tudo será tocado)

- [x] Formatação BRL: `MoneyDisplay.tsx`, `StatCard.tsx`, `StatementContainer.tsx` passam a usar
      um único helper exportado de `calculations.ts` (ex.: `splitBRL(value): { int, dec }`)
- [x] Máscara de moeda: `CurrencyInput.tsx` passa a importar de `masks.ts` (fonte única)
- [x] Cotação USD/BRL: `Header.tsx` deixa de fazer fetch inline e consome `lib/exchange.ts`
      via server component/action (cache de 5 min compartilhado); extrair o fallback `5.65`
      para constante única `FALLBACK_USD_BRL`
- [x] Corrigir "Disponivel" → "Disponível" em `import-lot-status.ts`


### 1.4 Sentry (free tier: 5k erros/mês)

**Repo:** https://github.com/getsentry/sentry-javascript (MIT)

```bash
npx @sentry/wizard@latest -i nextjs
```

- [x] Configurar `beforeSend` com scrubbing: NUNCA enviar `base64Data`, `password`, `pixKey`, cookies
- [x] `tracesSampleRate` baixo (0.1) para não estourar o free tier
- [x] ⚠️ O wizard assume `middleware.ts` padrão — validar manualmente a integração com `src/proxy.ts`
      consultando `node_modules/next/dist/docs/` (regra do `AGENTS.md`)


---

## FASE 2 — Storage e PDF

### 2.1 Migrar documentos de base64 → Cloudflare R2 (free tier: 10 GB, egress zero)

R2 é S3-compatível; SDK oficial da AWS (Apache-2.0):

```bash
npm i @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

**Passo 1 — Schema (migration `add-storage-key`):**

```prisma
model Document {
  // ...campos atuais
  base64Data String?   // passa a ser opcional durante a transição
  storageKey String?
  mimeType   String?
}
// idem em KycDocument (frontPath/backPath ganham frontKey/backKey)
```

**Passo 2 — `src/lib/storage.ts`:**

```ts
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});
const BUCKET = process.env.R2_BUCKET!;

export async function getUploadUrl(key: string, contentType: string) {
  return getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), { expiresIn: 300 });
}
export async function getDownloadUrl(key: string) {
  return getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 300 });
}
export async function deleteObject(key: string) {
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
```

**Passo 3 — Fluxo novo:**
1. Client pede URL de upload via action (que valida role, tipo e tamanho ≤ 10 MB e gera a `storageKey`
   com padrão `"{entidade}/{entidadeId}/{cuid}.{ext}"`).
2. Client faz `PUT` direto no R2 (arquivo não passa mais pelo servidor Next).
3. Action de confirmação grava o registro `Document` com `storageKey` + `mimeType`.
4. Download: action valida ownership (mesma lógica do 0.1) e retorna presigned URL de 5 min —
   **isso elimina estruturalmente a classe de IDOR de documento**, pois toda URL expira.

**Passo 4 — Migração dos dados existentes** (`scripts/migrate-docs-to-r2.mts`, rodar com `tsx`):
lê cada linha com `base64Data`, decodifica, sobe ao R2, grava `storageKey`, zera `base64Data`.
Rodar em lotes de 50 com log de progresso; manter backup do banco antes.

**Passo 5 —** Após 2 semanas estáveis: migration removendo `base64Data`/`frontPath`/`backPath`.

- [x] Variáveis na Vercel: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
- [x] Atualizar TODOS os pontos de upload: KYC (investidor), documentos gerais (investidor),
      documentos societários (tomador), contrato (admin), documentos de lote/projeto/cliente
- [x] Atualizar seção 2 e 12 do `CONTEXTO_PROJETO.md` (remover itens 15/16 quando concluído)


### 2.2 PDF real no servidor com `@react-pdf/renderer`

**Repo:** https://github.com/diegomura/react-pdf (MIT)

```bash
npm i @react-pdf/renderer
npm rm jspdf   # dependência morta
```

Criar `src/lib/pdf/` com um template por fluxo:

| Template | Substitui `window.print()` em |
|---|---|
| `ExtratoPDF.tsx` | `/investidor/extrato` e `/dono-projeto/extrato` |
| `InformeRendimentosPDF.tsx` | Perfil do investidor (IRPF) |
| `PropostaSimulacaoPDF.tsx` | Simulador (admin, investidor, tomador) |
| `ContratoPDF.tsx` | Geração do contrato de investimento |

Padrão de action:

```ts
import { renderToBuffer } from "@react-pdf/renderer";

export const generateStatementPdf = investorAction.action(async ({ ctx }) => {
  const data = await buildStatement(ctx.session.id);
  const buffer = await renderToBuffer(<ExtratoPDF data={data} />);
  const key = `pdfs/${ctx.session.id}/extrato-${Date.now()}.pdf`;
  await uploadBuffer(key, buffer, "application/pdf"); // helper no storage.ts
  return { url: await getDownloadUrl(key) };
});
```

- [x] ⚠️ `renderToBuffer` roda em runtime Node (não Edge) — garantir que as actions de PDF não
      estejam em segmentos com `runtime = "edge"`
- [x] ⚠️ Validar o layout do Informe de Rendimentos com o contador antes de liberar (estrutura
      esperada pela Receita)
- [x] Manter o botão "Imprimir" do navegador como opção secundária durante 1 mês


---

## FASE 3 — Comunicação (e-mail, push, filas)

### 3.1 E-mail transacional: `react-email` + Resend (free tier: 3.000/mês, 100/dia)

**Repo:** https://github.com/resend/react-email (MIT). O serviço Resend tem free tier; se preferir
zero dependência de serviço, os mesmos templates renderizam HTML para envio via `nodemailer` + SMTP
próprio — mas a entregabilidade de SMTP próprio é ruim; o free tier do Resend é a rota recomendada.

```bash
npm i resend react-email @react-email/components
```

Criar `src/lib/email/` com templates:

- [x] `AporteConfirmadoEmail`, `ContratoDisponivelEmail`, `SaqueAprovadoEmail`, `SaquePagoEmail`,
      `SaqueRejeitadoEmail`, `KycAprovadoEmail`, `KycRejeitadoEmail`, `PropostaRecebidaEmail`,
      `SenhaResetadaEmail`, `ContaBloqueadaEmail`


**Helper unificado `src/lib/notify.ts`** (aproveita as preferências que o `User` JÁ tem):

```ts
export async function notifyUser(userId: string, event: NotifyEvent, payload: Record<string, unknown>) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  // 1. In-app (comportamento atual, mantido)
  await prisma.notification.create({ data: { userId, ...mapToNotification(event, payload) } });

  // 2. E-mail, respeitando notifyOpportunities / notifyTransactions / notifyDocuments
  if (shouldEmail(user, event)) {
    await sendEmail(user.email, event, payload); // não-bloqueante via fila (3.3)
  }

  // 3. Web Push (3.2)
  await sendPushIfSubscribed(userId, event, payload);
}
```

- [x] Substituir as criações diretas de `Notification` espalhadas pelas actions por `notifyUser()`
- [x] Configurar domínio próprio no Resend com SPF/DKIM (grátis)


### 3.2 Web Push (custo zero — protocolo aberto)

**Repo:** https://github.com/web-push-libs/web-push (MPL-2.0)

```bash
npm i web-push
npx web-push generate-vapid-keys   # gerar chaves VAPID uma única vez
```

**Schema (migration `add-push-subscription`):**

```prisma
model PushSubscription {
  id        String   @id @default(cuid())
  userId    String
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@map("push_subscriptions")
}
```

- [x] Adicionar subscription no service worker (`src/app/sw.ts` — Serwist já está montado) +
      listener de `push` exibindo a notificação
- [x] Action `savePushSubscription` / `removePushSubscription` (com ownership)
- [x] Prompt de opt-in no portal (nunca pedir permissão no primeiro carregamento — pedir após
      uma ação relevante, ex.: primeiro aporte)
- [x] Caso de uso prioritário: `updateLotStatus` → push "Sua carga mudou de status: {status}"
- [x] ⚠️ Consultar `node_modules/next/dist/docs/` sobre service worker nesta versão (regra `AGENTS.md`)


### 3.3 Jobs em background: Inngest (free tier: 50k execuções/mês)

**Repo:** https://github.com/inngest/inngest (open source; alternativa: https://github.com/triggerdotdev/trigger.dev)

```bash
npm i inngest
```

Mover para fila (com retry automático e idempotência):

- [x] Notificação em massa na abertura de operação (`updateOperationStatus` → evento
      `operation/opened`, função Inngest itera investidores)
- [x] Envio de todos os e-mails (o `sendEmail` do 3.1 vira `inngest.send()`)
- [x] Futuro: verificação diária de investimentos `OVERDUE` (cron function)
- [x] Criar o route handler do Inngest (`src/app/api/inngest/route.ts`) — segundo `route.ts` do
      projeto; documentar no `CONTEXTO_PROJETO.md` (que hoje afirma existir apenas um)


---

## FASE 4 — PIX Gratuito (sem PSP)

> **Substituição do item pago.** Um PSP (Efí/Asaas/OpenPix) cobra por transação, mas dá webhook de
> confirmação automática. A alternativa 100% gratuita: gerar o **BR Code estático/dinâmico local**
> (payload EMV do Bacen) apontando para a chave PIX da própria empresa. O pagamento cai direto na
> conta, sem intermediário e sem taxa — a limitação é que **a confirmação continua manual**
> (não há webhook). O fluxo abaixo minimiza essa fricção.

**Repos:** https://github.com/thalesog/pix-utils (MIT — gera/valida payload EMV) +
https://github.com/soldair/node-qrcode (MIT — renderiza o QR)

```bash
npm i pix-utils qrcode
```

### 4.1 Geração do QR no aporte

```ts
import { createStaticPix } from "pix-utils";
import QRCode from "qrcode";

export async function buildPixCharge(investmentId: string, amount: number) {
  const pix = createStaticPix({
    merchantName: "APTRADE",           // vem de SystemConfig.companyName (max 25 chars)
    merchantCity: "SAO PAULO",
    pixKey: process.env.COMPANY_PIX_KEY!,
    transactionAmount: amount,
    txid: investmentId.slice(0, 25),   // rastreável no extrato bancário
  });
  if ("error" in pix) throw new Error("Falha ao gerar PIX");
  const brCode = pix.toBRCode();
  const qrDataUrl = await QRCode.toDataURL(brCode);
  return { brCode, qrDataUrl };
}
```

### 4.2 Fluxo completo

1. `createInvestment` (já migrada para `investorAction`) retorna também `{ brCode, qrDataUrl }`.
2. Tela do investidor: QR Code + botão "Copiar código PIX" + upload de **comprovante** (vai para o
   R2 como `Document` categoria `"Comprovante"` vinculado ao investimento).
3. `notifyUser` avisa os admins (`notifyAdminsOnPendingInvestment` já existe no `SystemConfig`).
4. Admin em `/admin/aportes` vê o comprovante lado a lado e confirma — mesmo `confirmInvestment`
   atual, agora com muito menos idas e vindas.
5. O `txid` no payload = id do investimento → conciliação trivial no extrato bancário.

- [x] Campo opcional `pixTxid String?` no `Investment` (migration `add-pix-txid`)
- [x] Reaproveitar o mesmo fluxo no futuro upgrade para PSP (só troca a origem do QR e adiciona webhook)
- [x] Documentar no portal que a confirmação ocorre em até 1 dia útil


**Limitação assumida:** sem PSP não há confirmação automática nem estorno via API. Quando houver
volume, o upgrade para PSP é encaixe direto neste fluxo.

---

## FASE 5 — 2FA, Rate Limiting e Assinatura Eletrônica

### 5.1 2FA (TOTP) — `otplib` + `qrcode`

**Repo:** https://github.com/yeojz/otplib (MIT)

```bash
npm i otplib   # qrcode já instalado na Fase 4
```

**Schema (migration `add-totp`):**

```prisma
model User {
  // ...
  totpSecret    String?
  totpEnabled   Boolean  @default(false)
  recoveryCodes String?  // JSON de hashes bcrypt, 10 códigos
}
```

**Fluxo de ativação** (Perfil → Segurança, novo painel `TwoFactorPanel`):
1. Action `startTotpEnrollment`: gera secret (`authenticator.generateSecret()`), monta
   `otpauth://` URI, retorna QR (data URL). Secret fica em coluna, mas `totpEnabled=false`.
2. Usuário escaneia no app autenticador e digita o código → `confirmTotpEnrollment` valida
   (`authenticator.verify({ token, secret })`), seta `totpEnabled=true`, gera 10 códigos de
   recuperação (mostrados UMA vez; salvos como hash bcrypt).
3. `disableTotp` exige senha + código válido.

**Fluxo de login** (alteração em `loginPortalUser`/`loginAdmin`):
- Se `totpEnabled`: primeira etapa valida senha mas NÃO cria `Session` — retorna
  `{ requiresTotp: true, pendingToken }` (JWT curto de 5 min, propósito `"totp-pending"`).
- Segunda etapa (`completeTotpLogin`): valida `pendingToken` + código TOTP (ou código de
  recuperação, consumindo-o) → aí sim cria a `Session` e o cookie.

- [x] **Obrigatório para ADMIN** (bloquear acesso ao dashboard até ativar), opcional para os portais
- [x] Janela de tolerância: `authenticator.options = { window: 1 }` (`src/lib/totp.ts`, 2026-07-20)
- [x] `logAudit` em ativação/desativação/uso de código de recuperação (`TOTP_RECOVERY_CODE_USED` adicionado em `completeTotpLogin`, 2026-07-20)

### 5.2 Rate limiting — `@upstash/ratelimit` (free tier: 10k comandos/dia)

**Repo:** https://github.com/upstash/ratelimit-js (MIT)

```bash
npm i @upstash/ratelimit @upstash/redis
```

```ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export const loginLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "5 m"),   // 10 tentativas/5min por IP
  prefix: "rl:login",
});
```

- [x] Aplicar em `loginPortalUser`/`loginAdmin` por IP (complementa o lockout por conta já existente —
      o lockout atual não protege contra password spray em múltiplas contas) — também aplicado nas
      duas actions de conclusão de login com TOTP
- [ ] Aplicar nas actions de upload e no futuro webhook (ainda não feito — baixa prioridade, uploads já
      exigem sessão autenticada, o vetor de abuso anônimo relevante é só o login)
- [x] Fallback: se o Redis estiver indisponível, **permitir** o login (fail-open) — confirmado em
      `src/lib/rate-limiter.ts`. Log vai para `console.error`, não para o Sentry especificamente.

### 5.3 Assinatura eletrônica — alternativa gratuita em 2 níveis

> **Substituição do item pago.** Clicksign/ZapSign (ICP-Brasil) ficam para quando houver orçamento.
> O que dá para fazer de graça, em ordem crescente de robustez:

**Nível 1 (custo zero absoluto) — Aceite eletrônico com integridade verificável:**
Evoluir o `ContractSign` atual para "assinatura eletrônica simples" (admissível pela MP 2.200-2/2001
entre as partes, embora mais fraca que ICP-Brasil):

1. Contrato gerado pelo `ContratoPDF` (Fase 2.2) → calcular **SHA-256** do PDF e gravar no `Document`.
2. Investidor visualiza o PDF no portal e clica "Li e aceito os termos" + redigita a senha.
3. Action `signContract` grava: `contractSignedAt`, hash do PDF, IP, user-agent, e um
   `logAudit(CONTRACT_SIGNED)` com todos esses dados.
4. Página do contrato exibe o "carimbo": hash + data + identificação — qualquer parte pode
   verificar a integridade recalculando o hash.

**Schema (migration `add-contract-evidence`):**

```prisma
model Investment {
  // ...
  contractHash      String?
  contractSignIp    String?
  contractSignAgent String?
}
```

**Nível 2 (grátis em software, ~US$ 5/mês de infra — opcional) — Self-host de plataforma open source:**
- https://github.com/docusealco/docuseal (AGPL) ou https://github.com/documenso/documenso (AGPL) —
  fluxo completo de envelope, e-mail de convite, trilha de auditoria própria, webhook de conclusão.
  Só vale se aceitar o custo mínimo de hospedagem do container; caso contrário, ficar no Nível 1.

- [x] Implementar Nível 1 (elimina o fluxo frágil "baixa → assina fora → reenvia") — `signContract`
      recalcula o hash SHA-256 do contrato já disponibilizado pelo admin, exige a senha do investidor
      como segundo fator, grava IP/user-agent (`ContractSign.tsx`)
- [x] ⚠️ Limitação registrada em `CONTEXTO_PROJETO.md` (seção 2/12): para valor probatório máximo
      (ICP-Brasil), upgrade futuro pago

### 5.4 KYC — alternativa gratuita (aprimorar o manual)

> **Substituição do item pago.** Sem provedor, o KYC continua manual, mas fica mais forte de graça:

- [x] Validação de dígito verificador de CPF/CNPJ no cadastro (Fase 1.2) — barra cadastro lixo
- [x] Lookup BrasilAPI de CNPJ já existente (`lookupCnpj`): passar a **comparar** razão social/situação
      cadastral retornada com o que o usuário digitou e exibir divergências ao admin na tela de KYC
- [x] Checklist estruturado na tela `/admin/investidores/[id]/kyc`: documento legível? foto confere?
      dados batem com cadastro? — persistido no `reviewNote` como JSON
- [x] Exigir documentação societária revisável também para PROJECT_OWNER antes de
      `approveProjectOwnerAccess` — como o tomador não passa pelo mesmo fluxo de `KycDocument` do
      investidor, o equivalente implementado é bloquear a liberação de acesso sem ao menos um
      documento enviado para revisão naquele projeto especificamente

---

## FASE 6 — Financeiro e Regulatório (itens gratuitos)

### 6.1 Snapshot de taxas fiscais (corrige item 9 da seção 12)

**Schema (migration `add-cycle-rate-snapshot`):**

```prisma
model OperationCycle {
  // ...
  appliedSalesTaxRate Float?
  appliedOpExRate     Float?
}
```

- [x] `closeCycle` grava as taxas vigentes no momento do fechamento
- [x] `getFinancialCashFlow` passa a usar as taxas gravadas (fallback para as vigentes apenas em
      ciclos antigos sem snapshot, com flag visual "estimado" na UI)

### 6.2 Direito de desistência (preparação CVM 88 — custo zero)

```prisma
model Investment {
  // ...
  withdrawalDeadline DateTime?   // D+5 úteis a partir da confirmação
}
```

- [x] `confirmInvestment` calcula o prazo (usar `date-fns` + lista de feriados nacionais fixa em
      `src/lib/holidays.ts`)
- [x] Botão "Desistir do investimento" no portal, ativo durante a janela → status `CANCELLED`,
      reverte `fundedAmount`, notifica admins para estorno manual do PIX (`CancellationButton.tsx`,
      `requestInvestmentCancellation`)
- [x] `logAudit` na desistência (`INVESTMENT_WITHDRAWN_BY_USER`, `src/lib/actions.ts`)
- [ ] ⚠️ O enquadramento jurídico completo (registro CVM, conta segregada) NÃO é resolvível por
      software e continua exigindo assessoria — este item apenas deixa a plataforma pronta

### 6.3 Suitability bloqueante (deixa de ser decorativo)

- [x] Adicionar `riskLevel: "BAIXO" | "MEDIO" | "ALTO"` ao `FundingProject` (migration)
- [x] `createInvestment`: se perfil do investidor for incompatível (ex.: Conservador × ALTO),
      exigir aceite de termo de ciência de risco (checkbox + registro em `logAudit`) antes de prosseguir
- [x] Exibir o rating na tela de oportunidades (badge de risco em `/investidor/oportunidades` e
      `/investidor/oportunidades/[id]`, editável em `/admin/projetos/[id]` — `RiskRatingPanel.tsx`,
      2026-07-20; antes só existia na lógica de bloqueio, sem UI nenhuma para o admin definir por
      projeto nem para o investidor ver)

### 6.4 Rating manual do tomador + câmbio contratado

- [x] `FundingProject.ownerRating: "A" | "B" | "C" | "D" | "E"` (definido pelo admin em
      `/admin/projetos/[id]`, exibido na oportunidade — 2026-07-20; campo já existia no schema desde
      antes, mas sem nenhuma tela usando-o)
- [x] `ImportLot.contractedRate Float?` — câmbio efetivamente fechado, vs. `exchangeRate` estimado;
      coluna previsto × realizado de câmbio editável em `/admin/importacao/lotes` e exibida (média por
      operação) em "Performance por Operação" (`/admin/relatorios`) — 2026-07-20

### 6.5 Correções de UX pendentes

- [x] `InvestmentSettings.tsx`: migrar os 3 toggles de `localStorage` para colunas reais no `Investment`
      (`autoReinvest`, `notifyTransit`, `autoRedeem`) com action própria (`updateInvestmentSettings`).
      ⚠️ Persistem de verdade, mas nenhuma rotina do sistema lê esses campos ainda — item de débito
      técnico próprio na seção 12 do `CONTEXTO_PROJETO.md` (a decisão de produto "remover ou dar
      efeito real" continua em aberto)
- [x] Relatórios: adotar **TanStack Table** (https://github.com/TanStack/table, MIT) na tabela
      genérica de `/admin/relatorios` — paginação, ordenação e filtro por período client-side
      (os dados já chegam completos das actions de report) — `ReportDataTable.tsx`

---

## FASE 7 — Testes

### 7.1 Testes de integração com `prismock` (JÁ instalado, ocioso)

Prioridade — o dinheiro primeiro (`src/lib/__tests__/`):

- [x] `createInvestment`: limite CVM anual (varejo × qualificado), risco incompatível com suitability
      exigindo aceite de termo, desistência CVM 88 dentro/fora do prazo D+5. (Capacidade restante da
      operação, valor mínimo e operação fora de `OPEN`/`FUNDING` ainda não têm teste dedicado — a
      validação existe no código, só falta o `it()` específico; deixado como próximo incremento.)
- [x] `recomputeCycle`: piso zero de prejuízo (investidor nunca recebe share negativo) — 2026-07-20
- [x] `closeCycle`: imutabilidade (venda em ciclo `COMPLETED` deve falhar; fechar 2x deve falhar) — 2026-07-20
- [x] Saques: cálculo de saldo disponível (retornos − pago/aprovado − pendente), saque sem PIX — 2026-07-20
- [x] `getContractDocument`: os 3 roles (regressão do IDOR da Fase 0.1)
- [x] `updateSimulationStatus` (ACEITA): transação cria projeto + operação + investment corretamente,
      e confirma que só converte quando os dois lados aceitaram — 2026-07-20

15 testes de integração hoje (`src/lib/__tests__/actions.test.ts`) + 7 testes unitários do motor de
cálculo (`calculations.test.ts`) = 22 no total. Rodar no `npm test` existente (Vitest).

### 7.2 E2E com Playwright

**Repo:** https://github.com/microsoft/playwright (Apache-2.0)

```bash
npm init playwright@latest
```

Fluxos críticos (contra banco SQLite de teste seedado):

- [x] Login investidor (`e2e/login.spec.ts`) — ⚠️ cobre o caminho sem 2FA; o caminho com TOTP
      (Fase 5.1) ainda não tem cenário E2E dedicado, fica como gap conhecido
- [x] Aporte completo: oportunidade → QR PIX → upload comprovante → admin confirma (`e2e/aporte.spec.ts`)
- [x] Assinatura de contrato (Nível 1) (`e2e/assinatura.spec.ts`)
- [x] Solicitação e aprovação de saque (`e2e/saque.spec.ts`)
- [x] Fechamento de ciclo e reflexo no extrato do investidor e do tomador (`e2e/ciclo.spec.ts`)

- [x] `test:e2e` no `package.json`; roda no CI (`.github/workflows/ci.yml`, job `e2e-tests` separado
      do `unit-tests`)

---

## 8. Ordem de Execução Consolidada

| # | Fase | Duração estimada | Depende de |
|---|------|-----------------|-----------|
| 1 | Fase 0 — Segurança | 1–2 semanas | — |
| 2 | Fase 1 — safe-action, Zod, dedup, Sentry | 2–3 semanas | Fase 0 |
| 3 | Fase 2 — R2 + PDF | 2 semanas | Fase 1 (actions migradas) |
| 4 | Fase 3 — E-mail, Push, Inngest | 2 semanas | Fase 2 (templates usam PDF/links) |
| 5 | Fase 4 — PIX estático | 1 semana | Fases 2–3 |
| 6 | Fase 5 — 2FA, rate limit, assinatura, KYC+ | 2–3 semanas | Fase 1 |
| 7 | Fase 6 — Financeiro/regulatório grátis | 2 semanas | Fase 1 |
| 8 | Fase 7 — Testes | contínuo desde a Fase 0 | — |

Fases 4, 5 e 6 podem rodar em paralelo se houver mais de uma pessoa/agente.

---

## 9. O Que Ficou de Fora (pago — registrar para o futuro)

| Item | Por que ficou de fora | Substituto gratuito adotado |
|---|---|---|
| PSP de PIX (Efí/Asaas/OpenPix) | Taxa por transação | BR Code estático local (`pix-utils`) + comprovante + confirmação manual |
| Assinatura ICP-Brasil (Clicksign/ZapSign) | Por documento/plano | Aceite eletrônico com hash SHA-256 + trilha de auditoria |
| KYC automatizado (idwall/CAF/unico) | Por verificação | Manual aprimorado: validação de dígitos + confronto BrasilAPI + checklist |
| Bureau de crédito (Serasa/Boa Vista) | Por consulta | Rating manual A–E definido pelo admin |
| Assessoria jurídica CVM | Serviço profissional | **Sem substituto.** Software não resolve enquadramento regulatório |
| DocuSeal/Documenso self-host | ~US$ 5–10/mês de infra | Nível 1 de assinatura (hash + aceite) |

---

## 10. Repositórios GitHub — verificados em 2026-07-10

| Repositório | Licença | Uso neste plano |
|---|---|---|
| github.com/TheEdoRan/next-safe-action | MIT | Autorização central + validação de server actions |
| github.com/diegomura/react-pdf | MIT | PDF real no servidor |
| github.com/resend/react-email | MIT | Templates de e-mail em React |
| github.com/web-push-libs/web-push | MPL-2.0 | Push notification via PWA |
| github.com/inngest/inngest | Open source | Filas/jobs em background (free tier) |
| github.com/triggerdotdev/trigger.dev | Open source | Alternativa ao Inngest |
| github.com/thalesog/pix-utils | MIT | Geração de BR Code PIX (EMV) local |
| github.com/soldair/node-qrcode | MIT | Renderização do QR Code |
| github.com/yeojz/otplib | MIT | 2FA TOTP |
| github.com/upstash/ratelimit-js | MIT | Rate limiting (free tier Upstash) |
| github.com/carvalhoviniciusluiz/cpf-cnpj-validator | MIT | Dígito verificador CPF/CNPJ |
| github.com/getsentry/sentry-javascript | MIT | Monitoramento de erros (free tier) |
| github.com/TanStack/table | MIT | Tabelas dos relatórios |
| github.com/microsoft/playwright | Apache-2.0 | Testes E2E |
| github.com/pdfme/pdfme | MIT | Alternativa ao react-pdf (templates visuais) |
| github.com/docusealco/docuseal | AGPL | Assinatura self-host (opcional, Nível 2) |
| github.com/documenso/documenso | AGPL | Alternativa ao DocuSeal (opcional) |
| github.com/novuhq/novu | Open source | Alternativa de orquestração de notificações |

⚠️ Atenção às licenças **AGPL** (DocuSeal/Documenso): se algum dia forem modificados e oferecidos
como serviço, a licença exige disponibilizar o código. Usados sem modificação (self-host puro),
não há impacto no código da APTRADE.

---

## 11. Checklist de Encerramento de Cada Fase

- [ ] Todos os itens da fase marcados
- [ ] Migrations aplicadas e `prisma generate` rodado (cliente em `src/generated/prisma/`)
- [ ] Testes da fase passando (`npm test`)
- [ ] `CONTEXTO_PROJETO.md` atualizado na mesma tarefa (seções relevantes + remoção dos itens
      corrigidos da seção 12) — regra da seção 13
- [ ] Itens novos de débito técnico (se surgirem) adicionados à seção 12
