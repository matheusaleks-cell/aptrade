# Plataforma Aptrade — análise contra o modelo de negócio (29/11/2026)

## O modelo (como entendi)

Três partes em cada projeto de importação:

| Parte | Quem é | O que faz | O que precisa ver |
|---|---|---|---|
| **Tomador** | Empresário com a ideia/loja (ex.: Matheus, loja de motos elétricas) | Recebe o produto e **vende** | Andamento da importação, estoque, o que vendeu, quanto ganhou, documentos |
| **Investidor** | Sócio investidor (ex.: Ciclano) | **Aporta** o capital | Tudo da operação: status, o que está vendendo, por qual canal, números, documentos; decidir **reinvestir ou encerrar** (no início ou no fim) |
| **Aptrade** | Trading | Estrutura o projeto, acha fornecedor, faz a importação e o desembaraço, administra | Tudo; e tem **a sua parte** na operação |

Tomador e investidor usam a plataforma **pelo celular e pelo PC, como um app**.

---

## Lacunas críticas (o modelo não funciona sem elas)

1. **A parte da Aptrade não existe no cálculo.** Hoje o lucro de cada ciclo é dividido só em `investorShare` (investidor) e `companyShare`, e o `companyShare` vai **100% para o tomador** (é o saldo de saque dele). A remuneração da Aptrade não aparece em lugar nenhum.
2. **O tomador não consegue registrar vendas.** Só o admin lança vendas (Operações → Ciclos). No modelo, quem vende é o tomador, na loja dele.
3. **A venda não diz qual produto nem por onde foi vendida.** A venda (`CycleSale`) tem só comprador, quantidade e preço. Faltam **produto/modelo** (ex.: "Moto X 2000W azul") e **canal** (loja física, Mercado Livre, site, atacado…). Também não há **estoque** por produto (quanto chegou × quanto vendeu × quanto resta).
4. **A escolha reinvestir/encerrar não é feita no início.** Existe como configuração no portfólio do investidor, mas não é perguntada no aporte nem lembrada no fim do projeto.
5. **O app instalado sempre abre na área do investidor** (`start_url: /investidor`): o tomador que instala o app cai na tela errada.

## O que provavelmente não se aplica (herança do projeto antigo)

| Item | Por quê |
|---|---|
| **Vendas** (pedidos de venda) e **CRM → Clientes** | Modelam a Aptrade vendendo mercadoria para clientes próprios. No modelo atual quem vende é o tomador; essas vendas não alimentam a operação do investidor. |
| **Limite CVM (R$ 20 mil/ano) e suitability** | Regras de crowdfunding público. Em sociedade privada intermediada pela Aptrade, bloqueiam o investidor com capital (o "Ciclano"). Hoje já impedem aportes. |

## O que está certo e fica

- **Captação:** Projetos (novo em fases), Operações, Simulador, Simulações, documentação, contrato.
- **Pessoas:** Usuários, Investidores, Tomadores; Funil de Leads (prospecção de investidores/tomadores).
- **Operacional:** Lotes de importação e Fornecedores (o trabalho da trading).
- **Financeiro:** Aportes, Saques, Distribuição.
- **Sistema:** Relatórios, Configurações, Segurança.
- **Portais:** dashboard, portfólio, extrato, saques, documentos, notificações, perfil, linha do tempo da importação (Track & Trace), PWA instalável com menu inferior.
- **Radar de Mercado:** útil para a Aptrade avaliar produtos; opcional para o investidor.

## Plano proposto (em fases)

1. **Divisão em três partes:** taxa/participação da Aptrade configurável por projeto; cálculo do ciclo passa a separar investidor, tomador e Aptrade; telas e relatórios mostram as três partes.
2. **Vendas pelo tomador:** produtos do projeto (catálogo com quantidade importada); o tomador lança vendas no portal (produto, quantidade, preço, canal, data); estoque calculado; o admin confere/ajusta.
3. **Visão do investidor:** painel do projeto com vendas por produto e por canal, estoque, evolução e documentos.
4. **Reinvestir ou encerrar:** escolha no aporte e lembrete/decisão ao fim de cada ciclo.
5. **Limpeza:** remover/ocultar o que não se aplica; ajustar limite CVM; app abrindo na área certa por perfil; revisar menus e dashboards de cada perfil para o celular.
