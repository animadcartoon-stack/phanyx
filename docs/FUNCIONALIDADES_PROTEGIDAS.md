# Inventário inicial de funcionalidades protegidas

Estado: inventário inicial, não certificado como homologado. Expandir por módulo e registrar evidências de testes. A presença de uma funcionalidade nesta lista não comprova seu funcionamento atual.

| Área | Comportamentos a preservar | Cobertura inicial |
|---|---|---|
| Editor administrativo | Botão flutuante PDF, prévia automática, modal PDF, rascunho, fontes, tamanhos, HEX, negrito, itálico, sublinhado, marca-texto, alinhamento, listas, tabelas, imagens, réguas, margens e paginação | Contratos estáticos e testes existentes; homologação visual pendente |
| Documentos | Variáveis formatadas, assinaturas, uma/duas vias, seis timbrados, período personalizado | Testes existentes; fidelidade de fonte no Chromium pendente (defeito conhecido) |
| Docentes | Turmas com/sem disciplina, chamadas, planejamento, cobertura, documentos, anexos, assinaturas | Inventário inicial; ampliar testes ponta a ponta |
| Discentes | Acesso às turmas, notas, frequência, documentos, biblioteca e comunicação | Inventário inicial; ampliar testes ponta a ponta |
| Acadêmico | Matrícula, rematrícula, cursos, turmas, optativas, transferências, cancelamentos | Inventário inicial; ampliar testes ponta a ponta |
| Financeiro | Planos, descontos, boletos, baixa, contratos e histórico | Inventário inicial; ampliar testes ponta a ponta |
| Transversal | Cinco idiomas, temas, responsividade, autenticação, permissões e isolamento institucional | Inventário inicial; ampliar testes ponta a ponta |
| Site público | Contato comercial e suporte abrem opções de e-mail no site, com acesso ao Gmail, Outlook, aplicativo de e-mail e cópia do endereço | Teste de regressão dos destinatários e botões |
| Documentos institucionais | Links de Política de Privacidade e Termos de Uso abrem páginas públicas com o canal pertinente. Enquanto provisórias, as páginas indicam o estado do documento e ficam fora do índice dos buscadores. | Testes de rotas e destinatários |

O editor administrativo remove linhas vazias no fim do modelo em uma única ação reversível. A limpeza preserva os elementos do documento e o espaçamento entre seções.

## Campos interativos em documentos

- O editor insere anexos em nova página nos modelos A4 e permite perguntas de escolha única configuráveis.
- A assinatura eletrônica do contrato exige as respostas obrigatórias e registra a opção escolhida na mesma transação da assinatura. O PDF usa o conteúdo emitido e marca as respostas gravadas.
- O PDF para assinatura presencial deixa as opções livres. O bloco de assinaturas automáticas aceita posição, largura e exibição de testemunhas.

## Defeito aberto
A Segoe Script solicitada no editor é substituída por Open Sans no Chromium do Preview atual. Não tratar como resolvido até verificar a fonte efetiva e o PDF. Não copiar fontes proprietárias nem alterar o catálogo silenciosamente.

## Central de Ajuda — navegação (25/11/2026)

Cada artigo começa com a finalidade da tela no idioma selecionado, antes do caminho de menu e do passo a passo. A introdução de Termos e autorizações é acompanhada de um exemplo A4 e de um recorte da assinatura eletrônica de contratos, com dados fictícios e zoom. O exemplo distingue a prévia do termo do fluxo de contrato com anexo interativo.

Preservar os guias dos três perfis, os cinco idiomas, as imagens já existentes e o visualizador com zoom. A seção inicial de cada artigo informa o menu e seus rótulos, os botões dentro das páginas e o acesso por celular quando disponível. Os mapas são representações visuais, sem dados de clientes. Acesso direto é indicado quando não há caminho completo identificado no menu. A cobertura por artigo está em `central-ajuda-caminhos-auditoria.md`.

Cobertura: 10 testes de navegação, incluindo 1.045 versões dos artigos e checagem das rotas nos arquivos de origem. Verificação visual no navegador e novas capturas reais dos menus permanecem pendentes; os mapas não substituem a homologação de cada tela protegida.

## Central de Ajuda — apresentação para iniciantes (25/11/2026)

Preservar imagens de procedimentos existentes, os cinco idiomas, acesso em outra guia, zoom por roda/botões/teclado, retorno de foco e os textos de navegação. O catálogo de capturas revisadas separa os perfis e guarda hash e coordenadas; a imagem só é associada quando contém o destino correspondente. Configurações da Instituição usa passos por campo e exemplos fictícios. Figuras do menu não certificam a cobertura das funções. Conferências e pendências estão em `central-ajuda-ilustrada.md` e no relatório por guia.

## Central de Ajuda — aulas, provas e certificados (02/12/2026)

Preservar as URLs anteriores e os 27 guias práticos nos cinco idiomas, com seus índices de capítulos, busca e sitemap. Novas figuras usam recortes próprios de procedimento e mantêm o zoom e os destaques existentes. Não associar uma captura a um controle que ela não mostra. Limites factuais: sair da aba pausa o acompanhamento da videoaula; não impede navegação externa. Discursivas exigem correção manual. Os limites de modelos são 1/20/ilimitados por plano e o menu de exportação do editor ainda informa desenvolvimento. Evidências e cobertura parcial: `central-ajuda-tutoriais-redacao.md`.

## Central de Ajuda — Termos e autorizações (02/12/2026)

Preservar o guia próprio nos cinco idiomas, o caminho Configurações → Termos e autorizações, 33 passos, os nove tipos de pergunta disponíveis, os recortes revisados e o zoom. O guia distingue configuração, rascunho e publicação, nome fixo, novas versões por salvamento, abrangência, desativação sem exclusão e histórico somente para consulta. Não prometer coleta de consentimento, integração automática com matrícula ou PDF final: as limitações da página continuam explícitas. Os nomes substituídos nas capturas são exemplos e não alteram cadastros. Evidências e limites: `central-ajuda-termos-autorizacoes.md`.
## Termos e autorizações — períodos letivos (02/12/2026)

Preservar a opção de todos os períodos (valor nulo), o isolamento institucional, o filtro combinado de cursos e polos e as versões já publicadas. Os períodos anuais e semestrais são obtidos dos cadastros de turmas e períodos de matrícula/rematrícula, não das matrículas individuais. Uma seleção antiga indisponível deve ficar visível, sem ampliar a abrangência automaticamente.

## Oferta de migração PHANYX

A página inicial e Planos levam à oferta pública e ao canal comercial existente. O Master emite convite de adesão para uma proposta aprovada com CNPJ, e-mail, plano e componentes elegíveis. Preserve a adesão comum, Pix, boleto, cartão, os 60 dias gratuitos e o cálculo regular por alunos ativos e polos. A promoção aplica 70% aos componentes contratados nos ciclos 1 a 12 e o valor regular a partir do ciclo 13.

## Matrícula pública IBE — Profetas Menores

A oferta de Natal tem link próprio, uma cobrança de R$ 49,90 e três disciplinas na turma CV-PM-T01 do polo SEDE. Preservar as regras de seleção, preços e pagamentos do checkout de Teologia. O servidor resolve a oferta pelo vínculo da turma, inclusive quando disciplinas são compartilhadas entre cursos. O pagamento precisa estar recebido no Asaas para gerar matrícula, caixa fechado, lançamento e contrato. O e-mail de acesso e assinatura pode ser reenviado pelo reprocessamento do evento sem duplicar registros acadêmicos ou financeiros. Estornos e disputas ficam registrados para conciliação no Master. A conciliação das sessões do curso consulta a cobrança original no Asaas de produção, pela tarefa agendada ou pelo botão do caixa. As duas entradas usam a mesma operação de baixa e matrícula do webhook.

O Pix direto do IBE pode ser recuperado pela página da oferta com o CPF e o e-mail da inscrição original. O link é enviado ao e-mail registrado quando existe um pedido vigente. Solicitações repetidas preservam a mesma referência e o prazo inicial.

## Preço integral do curso

O cadastro opcional fornece valor integral, desconto comercial em porcentagem ou reais, valor final, taxa de matrícula separada e pagamento à vista ou em mensalidades. A matrícula administrativa só usa a condição quando ela é selecionada para o curso completo. As parcelas fecham em centavos e os valores aceitos acompanham o contrato e os lançamentos.

O checkout do Bacharel usa esta configuração para a seleção completa, preservando os preços de módulos e disciplinas e os pré-requisitos. O checkout de Profetas Menores mantém pagamento único, com os valores da promoção original quando o curso vinculado ao polo ainda não tem configuração. As inscrições guardam a condição aceita para o processamento do Asaas, o financeiro e o contrato.

Na criação e na edição de cursos, o preço normal e o preço promocional são identificados no cadastro. O preço promocional exibido considera apenas o curso. A forma escolhida oferece pagamento único ou mensalidades na matrícula administrativa. Cadastros anteriores com as duas opções conservam ambas enquanto a forma de cobrança não for escolhida.


## Recebimentos institucionais — confirmação de checkout por conta

A parcela de matrícula online vinculada conserva a conta de recebimento original. A consulta de confirmação de Profetas Menores utiliza essa conta, sua instituição, moeda e identidade verificada; vínculos incompletos ou divergentes não recorrem à credencial global. Webhook autenticado por conta confere os identificadores da parcela e reutiliza o processador de compensação existente. Parcelas históricas sem vínculo mantêm a consulta de produção anterior. A habilitação de outra carteira é limitada ao fluxo acadêmico com confirmação individual implementada e webhook cadastrado; os demais checkouts mantêm a trava de compatibilidade. Não alterar adesões, assinaturas, créditos de IA ou as variáveis comerciais.

A transição dos checkouts existentes só usa a carteira histórica quando o fluxo e a instituição original são autorizados no servidor e as credenciais apontam para a mesma carteira. Enquanto a identidade cadastral estiver incompleta, não atribuir vínculo novo à parcela. Depois de verificada, a conta deve ser usada explicitamente e a invalidação posterior não autoriza retroceder ao caminho antigo. Consulta de parcelas já vinculadas compara o hash imutável da carteira, inclusive após inativação ou rotação de chave.

## Contas financeiras — identificação e ajuda (10/12/2026)

Preservar ID e datas originais do cadastro, com hora até segundos e fuso institucional visível (UTC como alternativa); createdAt não é data de abertura bancária e updatedAt inclui alterações técnicas. A ajuda mantém a URL, cinco idiomas e zoom, com 30 passos e 24 recortes de campos vazios. Cadastro novo não aceita ativação sem o respectivo segredo. Não exibir credenciais nem alterar roteamento, ambiente ou conta padrão para produzir imagens. Evidências e limites em `contas-financeiras-ajuda-20261210.md`.

## Removedor de Fundo público
A página e o fluxo básico continuam públicos, sem login obrigatório, nas cinco rotas localizadas e com tema escuro fixo. Preservar a seleção por teclado, a rejeição de arquivos acima de 10 MB sem apagar uma edição válida, a tradução da varinha e a moldura de corte limitada à foto. PNG e WebP preservam transparência; JPG usa fundo branco. Esta validação não altera serviço de IA, créditos ou pagamentos.

## Navegação e datas acadêmicas nos portais
Preservar os endereços antigos do Portal do Aluno como atalhos para Disciplinas e Boletim reais, dentro do portal autenticado. Não ler notas de demonstração ou fixar a identidade de um estudante no navegador. Datas de início e fim nas turmas docentes são dias do calendário e não devem recuar um dia ao mudar o fuso do navegador. Os rótulos mantêm o formato do idioma ativo; horários e instantes reais não são convertidos por essa regra.

## Conferência administrativa e boletim
A consulta de Notas no Administrativo é somente leitura por turma, com registros reais de provas/atividades na própria instituição. A correção da entrega é feita pelo professor autorizado, respeita a nota máxima e só confirma após resposta de persistência. O atalho legado não é via de lançamento.
O boletim preserva os valores e máximos originais e o calendário de liberação. Seu indicador é descritivo e não representa média oficial, pesos, aprovação ou certificado. Notas retidas ou vazias não entram no cálculo; zero registrado entra. Não alterar resultados nem históricos para exibir o indicador.

## Modelos de documentos — variáveis internacionais

O catálogo exibe, copia e insere códigos em inglês. Os equivalentes em português continuam aceitos, inclusive em modelos antigos. Preservar a competência obrigatória do holerite e o vínculo com o processo de cancelamento ou trancamento. O CPF continua distinto do documento de identidade; para passaporte e outros documentos usar os campos de tipo e número de identificação.

Na emissão administrativa, a matrícula define a moeda quando registrada, sem conversão cambial. Não somar lançamentos explicitamente registrados em moedas diferentes. A data de nascimento e as datas civis de trancamento não dependem do fuso do servidor. O PDF novo preserva idioma e fuso usados na emissão; os documentos antigos mantêm seu padrão e seus dados salvos. No histórico administrativo as horas aprovadas vêm do Resultado Final oficial, sem calcular índice acadêmico a partir das notas de provas.

## Emissão de modelos de RH — escolha do registro

Para novas emissões administrativas de férias, rescisão e ASO, selecionar o registro explicitamente. A lista e a emissão devem concordar: mesma instituição e funcionário, sem registros arquivados ou cancelados, e com tipo de exame compatível com o modelo. O atalho legado aceita o ID correto ou um único registro compatível; nunca escolhe automaticamente entre vários. Nenhum documento emitido é reprocessado.

Nos modelos de férias/rescisão usados por instituições estrangeiras, requerer confirmação da moeda original. A moeda não está registrada nesses lançamentos de RH e não se faz conversão nem se presume a moeda da instituição. Não usar verbas e blocos específicos do Brasil em modelos estrangeiros, nem misturar valores de folha, férias e rescisão com uma confirmação única.

## Migração escolar — notas históricas e vencimentos

As notas importadas conservam valor e escala original, vinculadas à disciplina e matrícula da instituição. Não criam provas nem tentativas, não compõem o indicador das avaliações atuais e ficam ocultas até liberação. Quando habilitada, a seção histórica do aluno mostra somente registros liberados do próprio titular. Ela não substitui o histórico escolar oficial.

Cada saldo de abertura tem data de vencimento original obrigatória, inclusive vencimentos anteriores à data de corte. Preservar a moeda e conciliar os totais com a origem sem registrar pagamentos nem disparar cobranças. A pré-validação permanece offline. Não há importação real nem ação de liberação em lote nesta revisão.
