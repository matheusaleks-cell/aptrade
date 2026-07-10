# Melhorias na Área Administrativa do Antigravity - Plano de Implementação

## Introdução
Este documento detalha as melhorias propostas para a área administrativa do sistema Antigravity, com base nas funcionalidades e fluxos de trabalho discutidos na reunião da APTRADE. O objetivo é aprimorar a clareza e a usabilidade do sistema para os operadores, integrando novas funcionalidades de forma eficiente e intuitiva. O foco principal reside na otimização do processo de gestão de leads, simulação de projetos, captação de investidores e acompanhamento de operações.

O ponto de partida de todo o fluxo é a calculadora/simulador: é nela que são apurados os números do projeto (custos, margem, retorno). Somente após o cálculo e o aceite do cliente é que um projeto é efetivamente iniciado no sistema — o cadastro de lead/cliente e as demais etapas administrativas passam a ser consequência desse aceite, e não um pré-requisito isolado.

## 1. Ponto de Entrada: Botão de Simulação no Dashboard

Para deixar esse fluxo evidente, a tela inicial da área administrativa deve oferecer um atalho direto para o simulador, em vez de exigir que o operador navegue até um menu secundário para começar.

### Passo a Passo para o Administrador:

1.  **Botão de Destaque no Dashboard:** Na parte inicial do dashboard, exibir um botão em destaque (ex: "Calcular Simulação" ou "Nova Simulação") que leve diretamente ao Módulo Simulador de Projetos (seção 3).
2.  **Executar o Cálculo:** O operador preenche os dados do projeto e executa a simulação, conforme detalhado na seção 3.
3.  **Decisão do Cliente:** Os resultados são apresentados/enviados ao cliente. O sistema deve permitir registrar o retorno do cliente (aceite ou recusa) associado a essa simulação.
4.  **Aceite → Início do Projeto:** Caso o cliente aceite os números simulados, o sistema deve permitir converter essa simulação em um projeto ativo com um único clique/ação, disparando o cadastro completo da empresa e o processo de liberação de acesso (seção 4).
5.  **Recusa ou Ajuste:** Caso o cliente não aceite, o operador deve poder editar os parâmetros e recalcular, mantendo o histórico de simulações associadas ao lead.

## 2. Gestão de Leads e Cadastro de Clientes

Para otimizar a entrada de novos clientes e projetos, a área administrativa do Antigravity necessita de um fluxo de trabalho claro para a captação e registro de leads. O sistema deve permitir que os operadores comerciais registrem informações essenciais e acompanhem o progresso de cada lead. Esse cadastro pode ser feito manualmente pelo operador a qualquer momento, ou automaticamente a partir do aceite de uma simulação (ver seção 1).

### Passo a Passo para o Administrador:

1.  **Acessar Módulo de Leads:** No menu principal da área administrativa, o operador deve navegar até a seção designada para "Gestão de Leads" ou "Clientes".
2.  **Registrar Novo Lead:** Clicar na opção "Adicionar Novo Lead" ou "Cadastrar Cliente". Um formulário detalhado será apresentado.
3.  **Preencher Informações do Lead:** Inserir dados como nome da empresa, contato, tipo de produto de interesse, necessidade de capital de giro, e outras informações relevantes para qualificação. O sistema deve permitir a associação do lead ao operador que realizou a captação.
4.  **Qualificação e Status:** Definir o status do lead (ex: "Novo", "Em Contato", "Qualificado"). O sistema pode incluir campos para notas internas e histórico de interações.
5.  **Visualizar Leads Cadastrados:** Uma lista de todos os leads deve estar disponível, com filtros e opções de busca para facilitar a localização e o acompanhamento.

## 3. Módulo Simulador de Projetos

O simulador é uma ferramenta estratégica para demonstrar a viabilidade de projetos de importação. Na área administrativa, ele deve ser configurável e permitir a geração de relatórios claros para apresentação aos clientes e investidores. A clareza dos cálculos e a visualização dos resultados são cruciais. Ele pode ser acessado tanto pelo botão de destaque no dashboard (seção 1) quanto a partir de um lead já cadastrado.

### Passo a Passo para o Administrador:

1.  **Acessar Módulo Simulador:** No menu da área administrativa, selecionar a opção "Simulador de Projetos" — ou usar o botão de destaque no dashboard (seção 1).
2.  **Criar Nova Simulação:** Clicar em "Nova Simulação" e selecionar o lead/cliente associado, caso já exista. O sistema deve carregar um formulário para entrada de dados do projeto.
3.  **Inserir Dados da Importação:** Preencher campos como:
    *   **Produto:** Descrição, quantidade, valor FOB.
    *   **Custos:** Frete, impostos (nacionalização), despesas operacionais (armazenagem, correio, etc.).
    *   **Venda:** Preço de venda estimado, margem de lucro desejada.
    *   **Investimento:** Percentual de capital do importador e do investidor.
4.  **Executar Simulação:** Após preencher os dados, clicar em "Calcular Simulação". O sistema processará as informações e exibirá os resultados.
5.  **Analisar Resultados:** Visualizar projeções de custos totais, lucro esperado, retorno sobre o investimento e a divisão de ganhos entre as partes. O sistema deve apresentar esses dados de forma gráfica e tabular.
6.  **Gerar Relatório:** Utilizar a função "Gerar PDF" ou "Exportar Imagem" para criar um documento resumido da simulação, que pode ser compartilhado com o cliente ou investidor.
7.  **Registrar Aceite:** Após o retorno do cliente, registrar o aceite ou a recusa da simulação (ver seção 1), permitindo que simulações aceitas avancem para o cadastro completo da empresa (seção 4).

## 4. Cadastro Completo da Empresa e Liberação de Acesso

Após o aceite da simulação (seção 1), o lead evolui de um cadastro simplificado (seção 2) para um cadastro completo da empresa, que passa a ser pré-requisito para o projeto entrar efetivamente em operação. Essa etapa formaliza os dados e documentos do cliente e culmina na liberação de acesso ao portal — tanto para o dono do projeto quanto para o(s) investidor(es).

### Passo a Passo para o Administrador:

1.  **Completar Cadastro da Empresa:** Coletar/validar os dados completos da empresa (razão social, CNPJ, endereço, representantes legais, dados bancários, etc.), complementando as informações básicas já registradas na fase de lead (seção 2).
2.  **Envio de Documentos:** Permitir que o cliente envie — ou o operador faça upload em nome dele — os documentos necessários para homologação (ex: contrato social, comprovante de endereço, documentos societários).
3.  **Análise e Aprovação do Cadastro:** O administrador revisa os dados e documentos enviados e aprova o cadastro, ou solicita correção/reenvio caso haja pendências.
4.  **Liberação de Acesso do Dono do Projeto:** Após aprovação, o sistema deve liberar o acesso do dono do projeto (o cliente/importador) ao portal, com visibilidade sobre o andamento da própria operação.
5.  **Liberação de Acesso do Investidor:** De forma equivalente, liberar o acesso dos investidores vinculados ao projeto assim que suas cotas forem confirmadas (ver seção 5).
6.  **Perfis de Acesso Distintos:** O sistema deve diferenciar claramente o perfil "Dono do Projeto" do perfil "Investidor", já que cada um enxerga informações e permissões diferentes dentro do dashboard (ver seção 7.4).

## 5. Gestão da Rodada de Investidores

Para facilitar a captação de recursos, a área administrativa deve oferecer ferramentas para organizar e apresentar projetos a potenciais investidores, gerenciando as cotas e o status de cada investimento.

### Passo a Passo para o Administrador:

1.  **Acessar Módulo de Investidores:** No menu da área administrativa, navegar até a seção "Gestão de Investidores" ou "Projetos para Investimento".
2.  **Selecionar Projeto para Investimento:** Escolher um projeto simulado, aceito pelo cliente (seção 1) e com cadastro completo aprovado (seção 4) para ser apresentado aos investidores.
3.  **Preparar Apresentação:** O sistema deve permitir anexar o relatório de simulação (PDF/imagem) e adicionar informações complementares sobre o projeto, como prazo de retorno e ganhos esperados.
4.  **Definir Cotas de Investimento:** Configurar o valor total necessário e a divisão em cotas (ex: 400 mil reais divididos em 4 cotas de 100 mil reais).
5.  **Gerenciar Investidores:** Registrar os investidores interessados, o número de cotas adquiridas e o status do investimento (ex: "Pendente", "Confirmado", "Recusado"). A confirmação do investimento deve disparar a liberação de acesso do investidor (seção 4).

## 6. Dashboard de Operações e Acompanhamento

O dashboard de operações é essencial para a transparência e o acompanhamento em tempo real dos projetos. Ele deve fornecer uma visão clara do status financeiro e documental de cada importação, tanto para os administradores quanto para o dono do projeto e os investidores.

### Passo a Passo para o Administrador:

1.  **Acessar Dashboard de Operações:** No menu da área administrativa, selecionar "Dashboard de Operações".
2.  **Visualizar Projetos Ativos:** Uma visão geral de todos os projetos em andamento deve ser exibida, com indicadores chave de desempenho.
3.  **Detalhar Operação:** Clicar em um projeto específico para ver os detalhes da operação.
4.  **Monitorar Previsto vs. Realizado:** O sistema deve apresentar um comparativo claro entre os valores previstos na simulação e os custos e receitas reais da operação (ex: valor aduaneiro real vs. previsto).
5.  **Gestão de Documentos:**
    *   **Upload de Documentos:** Permitir o upload de documentos como Invoice, comprovante de fechamento de câmbio, Swift, e comprovantes de despesas.
    *   **Visualização de Documentos:** Os documentos anexados devem ser facilmente acessíveis e visualizáveis.
6.  **Acompanhamento de Vendas e Ganhos:** Exibir o desempenho das vendas e os ganhos em ciclos (ex: 30, 60, 90, 120, 180 dias), com gráficos e tabelas que mostrem a evolução.
7.  **Passo a Passo da Carga:** Expor, em modo leitura, as etapas do lote de importação (pipeline hoje já usado internamente pelo admin: Pedido Feito → Em Trânsito → Nacionalizando → Disponível → Liquidado) tanto para o dono do projeto quanto para o investidor, para que ambos acompanhem em que fase a carga está.
8.  **Acesso do Dono do Projeto e do Investidor:** Configurar e gerenciar o acesso de ambos os perfis ao dashboard (liberados na seção 4), garantindo que cada um visualize apenas as informações pertinentes à sua operação/investimento.

## 7. Considerações Adicionais para o Administrador

### 7.1. Natureza Jurídica e Documentação

É fundamental que a área administrativa do Antigravity reforce a natureza da APTRADE como prestadora de serviços. O sistema deve facilitar a emissão de notas de prestação de serviço para ressarcimentos e garantir que a comunicação interna e externa esteja alinhada a essa premissa.

### 7.2. Integração e Configuração da IA

O administrador deve ter acesso a um painel de configuração para a IA, permitindo ajustes no layout e nas funcionalidades para garantir que a ferramenta seja clara e eficiente para todos os usuários. Isso inclui a possibilidade de testar e validar as interações da IA.

### 7.3. Monitoramento e Mitigação de Instabilidades (WhatsApp)

Caso haja integração com plataformas de comunicação como o WhatsApp, a área administrativa deve incluir ferramentas de monitoramento de status e logs para identificar e mitigar rapidamente quaisquer instabilidades, buscando alternativas ou soluções de contingência.

### 7.4. Integração com Rastreamento Aduaneiro (Siscomex / Mercado)

Hoje o acompanhamento da carga é feito manualmente: o operador avança o status do lote pelo próprio pipeline interno (Pedido Feito → Em Trânsito → Nacionalizando → Disponível → Liquidado), sem nenhuma integração automática com fonte externa. Duas linhas de integração futura foram identificadas, mas nenhuma está pronta para uso imediato:

*   **Portal Único Siscomex / Integra Comex (Receita Federal):** possui API oficial (REST, XML/JSON) com um módulo "API Recintos" para rastrear a carga dentro dos recintos alfandegados. Esse módulo ainda está em processo de implantação pela Receita Federal, sem data definida — não deve ser tratado como dependência para o MVP.
*   **APIs comerciais de container tracking** (ex: Vizion, SeaRates): cobrem majoritariamente carga marítima em contêiner via *bill of lading*. Não se aplicam a carga aérea, que seguiria o rastreio da própria transportadora/courier.

**Recomendação:** manter a atualização manual de status como fluxo principal por enquanto (já implementado) e só avaliar uma integração automática depois de definir o modal predominante de transporte (aéreo x marítimo), já que isso determina qual API faz sentido.

### 7.5. Gestão de Perfis de Usuários e Segurança

O sistema deve oferecer um controle robusto de perfis de usuários, permitindo ao administrador gerenciar pelo menos três perfis distintos: **Administrador/Operador**, **Dono do Projeto** e **Investidor** — cada um com telas e permissões próprias dentro do dashboard.

*   **Contas Homologadas:** Aprovação e gerenciamento de contas de donos de projeto e de investidores, condicionada à aprovação do cadastro completo (seção 4).
*   **Limites de Operação:** Definição de limites para transações ou visualização de informações.
*   **Notificações:** Configuração de alertas e notificações personalizadas.
*   **Segurança:** Ferramentas para monitorar acessos, gerenciar permissões e garantir a integridade dos dados.

## Conclusão

As melhorias propostas visam transformar a área administrativa do Antigravity em uma ferramenta mais poderosa e transparente, alinhada às necessidades da APTRADE. A implementação dessas funcionalidades, com um foco claro na usabilidade e na apresentação visual das informações, garantirá que os operadores possam gerenciar leads, simular projetos, captar investidores e acompanhar operações de forma eficiente e segura. A clareza no passo a passo é essencial para a adoção e o sucesso dessas novas funcionalidades.
