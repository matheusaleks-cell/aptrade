# Análise da Plataforma Aptrade — 18/11/2026

Análise feita navegando a plataforma rodando localmente (`npm run dev -- --webpack`, banco `dev.db`), área por área, com as contas de demonstração de **admin** e **investidor**. A área do **tomador (dono do projeto)** não foi navegada: não existe nenhuma conta de tomador no banco local (ver item F7).

Legenda de prioridade: 🔴 crítico · 🟠 importante · 🟡 ajuste · 🟢 está certo

---

## 1. Resumo

| | Qtd |
|---|---|
| 🔴 Críticos | 5 |
| 🟠 Importantes | 11 |
| 🟡 Ajustes | 12 |

O sistema é amplo e, no geral, **funciona**: todas as 25 páginas do admin e as 10 do investidor abriram sem erro, os 38 testes automatizados passam, e fluxos centrais (login, simulador, relatórios, KYC, saques, radar) respondem. Os problemas mais graves estão em **números financeiros exibidos ao investidor**, **dados do Radar de Mercado que podem ser fictícios** e **inconsistências entre regras de negócio e os dados**.

---

## 2. 🔴 Críticos

**C1. Extrato do investidor com saldo errado** — `src/components/StatementContainer.tsx:43-75`
- Os aportes aparecem como saída (“− R$ 50.000”), mas **somam** no saldo corrente (50k → 90k → 110k).
- O rendimento de +R$ 10.000 aparece com saldo R$ 60.000 (menor que o anterior).
- O card “Saldo líquido” mostra R$ 110.000 = aportes + retornos, rotulado como “saldo consolidado em conta”.
- A data do rendimento é **inventada**: data do aporte + 1 hora (`returnDate.setHours(+1)`), não a data real do pagamento.
- Impacto: o investidor vê um extrato financeiro incoerente.

**C2. Radar de Mercado exibe produtos fictícios como se fossem reais** — `src/lib/mercadolivre.ts:71` e `:221-231`
- Quando a API do Mercado Livre bloqueia a busca (403/401/400, comum hoje) ou não retorna nada, o sistema chama `generateEnrichedProducts()` e **gera anúncios inventados**, com o termo de busca colado no título (ex.: “Video da lampada esfera de Portátil Retrô 400 Jogos”).
- `soldQuantity` usa `Math.random()` quando a API não informa vendas (`:254`).
- Isso aparece para **investidores** em `/investidor/mercado` como “Anúncios líderes” e “+3890 vend.”, sem nenhum aviso.
- Impacto: decisão de investimento baseada em dado falso. Recomendo: nunca gerar dados; mostrar “dados indisponíveis” ou marcar claramente como estimativa.

**C3. Logout redireciona para `localhost:3000`** — `src/app/api/logout/route.ts:6`
- Usa `process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"`. Essa variável não está no `.env` atual. Se também não estiver na Vercel, **todo logout em produção manda o usuário para localhost**.
- O admin, ao sair, também cai no login do **investidor** (`/login`), não no `/admin/login`.
- Correção simples: redirecionar com base na própria requisição (`new URL("/login", request.url)`) e escolher o destino pelo papel.

**C4. Investidor com KYC pendente tem aporte liquidado; KYC aprovado sem documentos**
- Maria Oliveira: KYC **Pendente**, mas R$ 100.000 aportados e **liquidados** (Financeiro → Transações).
- João Silva: KYC **Aprovado**, mas a tela de KYC diz “Nenhum documento de identidade enviado”.
- A própria tela de documentos diz “após aprovação, você estará habilitado para realizar aportes”. Os dados violam essa regra. Verificar se a regra é aplicada no `investInOperation` e no fluxo do admin que confirma aportes.

**C5. Aporte impossível: “Mínimo R$ 10.000 / Máximo R$ 0,00”** — `/investidor/oportunidades/[id]`
- O limite CVM (R$ 20.000/ano para não qualificado, `src/lib/actions.ts:1193-1195`) já está estourado pelo João (R$ 100.000), então o máximo é zero.
- A regra está certa, mas a tela **mostra o botão “Investir” e o formulário** (“Confirmar aporte de R$ 0,00”) sem explicar o motivo.
- E os dados de demonstração violam o próprio limite CVM (R$ 100k para um investidor não qualificado).

---

## 3. 🟠 Importantes

**I1. Números diferentes para a mesma coisa**
- ROI do João: **10%** na ficha do admin, **20%** no dashboard do investidor.
- Projetos do João: **3** na lista de investidores, **2** “ativos” na ficha.
- Maria: **1** projeto na lista de usuários, **0** projetos ativos na ficha 360°.
- Cabeçalho do admin: “Vendas/Mês R$ 0,0k” enquanto o dashboard mostra R$ 540.000 de faturamento (as vendas são de abr–jun; “mês” = mês atual, mas não fica claro).

**I2. Financeiro: “Capital em giro R$ 0”** com duas operações em andamento (OP-002 aberta com R$ 120k; OP-003 em andamento com R$ 80k). Verificar a fórmula.

**I3. Financeiro: Regras de Distribuição vazias** — os 4 campos (Investidor/Empresa/Reserva/Reinvestimento %) estão em branco; a tabela `financial_distribution_rules` está vazia. Definir valores padrão.

**I4. Status internos em inglês na tela** — “SOLD”, “OPEN”, “IN_PROGRESS” aparecem no Dashboard, Operações e Portfólio do investidor, às vezes ao lado da tradução (“IN_PROGRESS · Vendido”). Traduzir todos via um mapa único.

**I5. OP-2026-003 marcada “Vendido” e “IN_PROGRESS” ao mesmo tempo**, sem custos realizados preenchidos.

**I6. Busca do topo não faz nada** — `src/components/Header.tsx:46-53`: o campo “Buscar transações ou operações…” não tem nenhum tratamento; o atalho “⌘K” mostrado no portal do investidor também não existe.

**I7. Página de Segurança (2FA) fora do menu** — `/admin/seguranca` só é acessível digitando a URL. E o texto diz “2FA é obrigatório para administradores”, mas a obrigatoriedade foi desativada em 07/08 (ver `CONTEXTO_PROJETO.md`). O 2FA do admin está **desativado**.

**I8. Relatórios com colunas técnicas** — ex.: “Performance por Operação” mostra `id`, `operationCode`, `productCategory`, `totalAmount` e IDs internos (`cmsih45…`). Precisa de rótulos em português e sem IDs. A descrição do “DRE / Financeiro” (“Pedidos de venda com informações de clientes”) não corresponde a um DRE.

**I9. Previsões de retorno vencidas sem alerta** — o dashboard do investidor mostra “Previsto: jun. de 2026” e “jul. de 2026” (já passados) como se estivessem em dia.

**I10. Investidor vê nomes de compradores** — “Vendas recentes” no dashboard do investidor lista os clientes da operação (Comércio XYZ, MegaEquip…). Avaliar se é informação comercial que deve ficar só com o admin.

**I11. Contratos não aparecem para o investidor** — João tem 3 aportes, mas “Meus documentos” está vazio (nenhum contrato).

---

## 4. 🟡 Ajustes

- **A1.** Falta de acentos em várias telas: “Visao”, “Custodia”, “Distribuicao”, “Decomposicao”, “Transacoes”, “Pagina”, “qualificacao”, “Negociacao”, “Importacao”, “Simulacao”, “Parametros”, “Aliquota”, “Cambio”, “Acoes”, “Dados Bancarios”, “Profissao”, “Obrigatorios”.
- **A2.** Dashboard do admin: o gráfico “Faturamento por Operação” aparece **duas vezes** (`AdminCharts.tsx` e `RevenueBarChart.tsx`).
- **A3.** Projetos: a coluna “Categoria” mostra o **NCM** (8414.10.00); a “Diversificação do portfólio” do investidor também mostra NCM em vez do nome do produto.
- **A4.** Dashboard do investidor: filtros exibem “all / all” (valor interno).
- **A5.** Simulador: “Fator ICMS” mostra `0,2222222222…` sem arredondar; a linha TOTAL mostra “ROI 313,69%” somando o lucro de todos os lotes sobre o capital inicial, o que não é ROI do investidor (ele fica com metade).
- **A6.** Configurações → Geral: CNPJ, telefone e e-mail de suporte da empresa estão vazios; eles aparecem nos PDFs gerados.
- **A7.** Os dois projetos ativos não têm **tomador** vinculado.
- **A8.** Login do investidor sem “Esqueceu a senha?” e com visual diferente do login do admin.
- **A9.** Não existe fluxo de recuperação de senha por e-mail para ninguém (só o admin pode resetar a senha de outro usuário em Usuários → ficha).
- **A10.** Fornecedores, Lotes de Importação, CRM (leads/clientes), Vendas, Saques e Notificações estão **sem nenhum dado** no banco local; não foi possível validar esses fluxos com dados reais.
- **A11.** Avisos no servidor: `JWT_SECRET` ausente (usa um fallback de desenvolvimento), Upstash Redis não configurado (rate limit desativado), e gráfico do Recharts renderizando com largura −1 no dashboard do admin.
- **A12.** Ambiente local: o Turbopack (`next dev` padrão) trava com “Next.js package not found” nesta máquina; com `--webpack` funciona. E o `better-sqlite3` precisou ser recompilado para o Node 24.

---

## 5. 🟢 O que está certo

- Login do admin e do investidor funcionando, com redirecionamento por papel e suporte a 2FA (TOTP + códigos de recuperação).
- Todas as páginas do admin e do investidor abrem sem erro no console nem no servidor.
- Simulador de lotes calcula e permite enviar proposta para tomador e investidor ao mesmo tempo.
- Ficha 360° do usuário (dados, KYC, financeiro, auditoria, resetar senha, excluir).
- Gestão de projetos com risco/rating do tomador, cadastro do tomador e linha do tempo.
- Regras de limite CVM implementadas no servidor.
- Separação do banco local x produção (Turso comentado no `.env`).
- 38 testes automatizados passando (`npx vitest run`).
- Rótulos de acessibilidade e formulários com validação em boa parte das telas.

---

## 6. O que foi alterado nesta sessão

- **Login do admin redesenhado** (`src/app/admin/login/page.tsx`): foto de importação em destaque à esquerda, formulário claro à direita, campos com rótulo e ícone, mostrar/ocultar senha, carregamento no próprio botão (removido o atraso artificial de 400 ms e a tela cheia de “Autenticando”), “Esqueceu a senha?” agora orienta a pedir reset a outro admin, layout responsivo (no celular a foto vira um banner no topo). O fluxo de 2FA foi mantido.
- **`better-sqlite3` recompilado** para o Node 24 (`npm rebuild better-sqlite3`).

### Correções dos 5 críticos (mesma data)

- **C1 Extrato** — `getInvestorStatement` (`src/lib/actions.ts`) agora monta os lançamentos no servidor: aportes (+), rendimentos (+, com a data de fechamento do último ciclo concluído da operação, não mais "aporte + 1h") e saques pagos (−). O saldo corrente é a posição na plataforma e o card virou "Posição atual". `StatementContainer.tsx` e o PDF (`actions-pdf-export.ts`) usam os mesmos lançamentos. Nova aba "Saques".
- **C2 Radar** — removido o gerador de anúncios fictícios e o `Math.random()` de vendas (`src/lib/mercadolivre.ts`); sem dado real, a lista fica vazia com aviso. Anúncios fictícios já gravados (id `MLB-ENRICHED-…`) são descartados na leitura. As telas não inventam mais vendas (`?? 50/100/120`) e o "~42.5% Líquida" fixo foi trocado pela contagem de anúncios. Obs.: todos os anúncios gravados no banco local eram fictícios; os termos em alta (API /trends) continuam aparecendo.
- **C3 Logout** — `src/app/api/logout/route.ts` redireciona usando a origem da própria requisição e manda admin para `/admin/login`.
- **C4 KYC** — `confirmInvestment` bloqueia a confirmação de aporte de investidor sem KYC aprovado (cobre aportes manuais e vindos de simulação); o botão fica desabilitado em Aportes. A aprovação manual pelo admin no cadastro foi mantida (pode ser intencional).
- **C5 Limite CVM** — `InvestForm.tsx` explica quando o limite anual (ou a capacidade restante) está abaixo do aporte mínimo, em vez de mostrar um formulário impossível; na lista, o botão vira "Ver detalhes".

### Achado novo durante as correções: os testes apagavam o banco local 🔴
Os testes de integração (`src/lib/__tests__/actions.test.ts`) definiam `DATABASE_URL=test.db` no corpo do arquivo, mas os `import` rodam antes, então o Prisma conectava no **`dev.db`** e os testes **apagavam usuários, projetos e aportes do banco local**. Isso aconteceu nesta sessão; o `dev.db` foi **restaurado a partir da versão do git** (idêntica ao estado anterior). Correção: `DATABASE_URL` do teste agora fica em `vitest.config.ts` (`test.env`) e a limpeza do `test.db` passou para um `afterAll` único no fim do arquivo. Verificado: 38/38 testes passam e o `dev.db` fica com o mesmo hash antes e depois.

### Correções dos itens importantes (mesma data)

- **I1 Números** — lista de investidores contava **operações** como "Projetos" (`actions-investors.ts`); agora conta projetos. ROIs ganharam rótulos explícitos: admin "Retorno s/ total aportado" (recebido ÷ aportado) e investidor "ROI dos Projetos Finalizados". Cabeçalho: "Vendas/Mês" → "Vendas no mês".
- **I2 Capital em giro** — o card mostrava o total de **pedidos de venda** (`salesOrdersTotal`). Agora soma os aportes confirmados em operações não liquidadas (`actions-financial.ts`).
- **I3 Regras de distribuição** — **falso positivo da análise**: os campos já vinham com 50/50/0/0 (a leitura de texto da página não mostra o valor de inputs).
- **I4 Status em inglês** — nova função `statusLabel()` em `StatusBadge.tsx`, usada no Dashboard, gráfico, Operações e Portfólio do investidor.
- **I5 "IN_PROGRESS · Vendido"** — o "Vendido" era um **botão** de mudança de status com cara de etiqueta e sem confirmação. `OperationActions.tsx`: rótulos de ação ("Marcar como vendida →", "Encerrar captação →", "Voltar para rascunho") e confirmação antes de mudar.
- **I6 Busca** — admin: busca do topo leva a Usuários filtrado (nome, e-mail, CPF/CNPJ, empresa). Investidor/tomador: campo e falso atalho ⌘K removidos.
- **I7 Segurança** — "Segurança (2FA)" no menu Sistema; texto não diz mais que 2FA é obrigatório.
- **I8 Relatórios** — colunas em português, IDs internos ocultos, status traduzidos, valores em R$ e datas formatadas (tela e CSV). "DRE / Financeiro" renomeado para "Pedidos de Venda" (é o que ele lista).
- **I9 Previsões vencidas** — marcadas como "Atrasado" no painel do investidor.
- **I11 Contratos** — não era bug de exibição (nenhum contrato foi enviado nos dados), mas o admin só podia enviar contrato em aportes **pendentes**. Nova seção em Aportes: "Aportes confirmados sem contrato", com envio.
- **I10 Nomes de compradores visíveis ao investidor** — por decisão do usuário, **ocultados**. O nome é retirado já no servidor (`withoutBuyer` em `src/lib/actions.ts`, aplicado em `getInvestorDashboardData` e `getOperationDetail`), então não chega ao navegador; a coluna "Comprador" saiu do painel e do detalhe da operação. O admin continua vendo os compradores.
- **Achado extra:** `getCycleSales` era uma server action pública sem checagem de login (qualquer visitante podia listar vendas e compradores de um ciclo). Agora exige admin.

Observação de dados: a OP-2026-003 tem "Captado" R$ 80.000 na operação, mas só R$ 20.000 em aportes registrados (o relatório de performance mostra 20.000). É inconsistência dos dados de demonstração (`fundedAmount` x soma dos aportes), não do cálculo.

## 7. Não verificado

- Área do **tomador** (`/dono-projeto/*`): nenhuma conta de tomador no banco local. Para testar, criar uma em Admin → Tomadores → Novo.
- Fluxos que dependem de dados vazios (A10) e de serviços externos (e-mail, R2, Inngest, push).
- Versão mobile das áreas internas (só o login do admin foi conferido no celular).
