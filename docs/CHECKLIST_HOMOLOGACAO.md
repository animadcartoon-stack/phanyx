# Checklist antes de publicar

- [ ] Branch baseada na main atual; escopo e arquivos afetados revisados.
- [ ] Teste reproduz o defeito e passa após correção; nenhum teste removido para mascarar falha.
- [ ] npm run test:regressao, npm run lint e npm run typecheck aprovados; build do Preview aprovado.
- [ ] Teste de navegação, permissões, isolamento institucional e fluxos diretamente relacionados.
- [ ] Interface em desktop e celular, temas e cinco idiomas, quando afetados.
- [ ] Site público: verificar os botões comerciais e de suporte em um navegador sem aplicativo de e-mail padrão, incluindo as opções de webmail e cópia.
- [ ] Central de Ajuda — conferir se a finalidade precede o caminho em cada idioma. Em Termos e autorizações, abrir o exemplo A4, ampliar o recorte fictício de assinatura de contrato e conferir o link para Contratos.
- [ ] Rodapé: abrir Política de Privacidade e Termos de Uso, verificar o conteúdo exibido e conferir o destinatário de cada página.
- [ ] Editor: botão flutuante, prévia automática, rascunho, seleção e formatação, tabelas e assinatura.
- [ ] Editor: limpar o fim de um modelo com uma folha vazia, conferir a prévia e usar Desfazer para restaurar as linhas removidas.
- [ ] PDF: comparar editor, prévia e documento final; conferir fonte efetiva (CDP ou fontes incorporadas), tamanho, cor, peso, estilo, paginação e timbrado. Usar dados fictícios em ambiente isolado.
- [ ] Registrar falhas conhecidas, evidências, riscos e procedimento de reversão. Não mascarar regressão preexistente como sucesso.
- [ ] Aprovação explícita antes de merge; CI obrigatório configurado no GitHub.

## Campos interativos e anexos

- [ ] Adicionar três escolhas ao Anexo IV de um contrato fictício. Conferir a quebra entre contrato e anexo e imprimir com todas as opções em branco.
- [ ] Tentar assinar com pergunta obrigatória em branco. Assinar depois com respostas mistas e conferir a marcação no PDF. Reabrir o link e a via administrativa.
- [ ] Arrastar o bloco automático para antes e depois do anexo. Conferir as três assinaturas, a largura, a opção de testemunhas e a ausência de duplicação.
- [ ] Aplicar a migração de respostas no banco de Preview, com dados fictícios, antes de testar o fluxo completo.

## Central de Ajuda — revisão de caminhos (25/11/2026)

- [x] Branch atualizada a partir da main `80703c0`; alterações restritas à ajuda, auditoria e testes.
- [x] Teste do defeito falha na base sem a correção (primeiro acesso à instituição não explica o menu).
- [x] Dez testes específicos aprovados; 209 artigos em cinco idiomas, rotas de origem e assets conferidos.
- [x] `npm run lint` aprovado com avisos já presentes no repositório.
- [ ] `npm run test:regressao` integral verde: 811 aprovados, cinco falhas e um ignorado. As mesmas cinco falhas se reproduzem nos arquivos da main sem esta alteração.
- [ ] `npm run typecheck`: processo encerrado pelo ambiente (`Killed`); resultado não certificado.
- [ ] Build externo e teste visual de Preview. O navegador de testes não concluiu o carregamento da prévia; nenhuma nova captura de menu foi certificada.
- [ ] Revisão do responsável e aprovação antes de merge/publicação.

As cinco falhas preexistentes ficam em `academico-grade-ofertas`, `avulsos-sem-grade-rotas-legadas`, `certificados-logo-qr-validacao`, `desconto-pontualidade` e `matricula-mesma-tela-fonte`. Esta alteração não modifica esses fluxos nem enfraquece seus testes. Usar `docs/central-ajuda-navegacao-previa.html` como prévia local, sem tratá-la como evidência de homologação visual.

## Manual para iniciantes — etapa ilustrada (25/11/2026)

- [x] Capturas novas revistas sem identificação pessoal, separadas por perfil e com hash registrado.
- [x] 17 testes específicos aprovados; 1.045 versões dos artigos conferidas.
- [x] Instituição com 26 passos e 27 recortes de exemplos fictícios.
- [x] Prévia local conferida em português no computador, incluindo zoom por teclado e roda, Escape e retorno de foco.
- [x] Lint aprovado com avisos já presentes.
- [ ] Suíte geral verde: 821 aprovações, cinco falhas preexistentes e um ignorado.
- [ ] Typecheck: processo encerrado pelo ambiente, código 137.
- [ ] Todos os procedimentos ilustrados e explicados: 173 artigos ainda sem imagens do procedimento; a revisão de completude de todos os fluxos está pendente.
- [ ] Conferência em celular e demais idiomas; build/Preview externo; autorização para merge/publicação.

Não considerar concluído o pedido de manual completo apenas porque 166 artigos receberam prints do caminho pelo menu.

## Integração para publicação — 25/11/2026

- [x] Baseada na main `e015795c`, preservando integralmente a versão `6fc62b3b` já publicada (anexos, editor e navegação móvel).
- [x] Conflito do checklist resolvido mantendo as verificações das duas versões.
- [x] Instruções móveis ajustadas nos cinco idiomas para Menu → Páginas e Menu → Preferências; novo teste reproduziu a orientação desatualizada antes da correção.
- [x] 18 testes específicos e suíte geral: 856 aprovados, zero falhas e um ignorado.
- [x] Lint aprovado com avisos existentes.
- [x] Prévia `1c415d31` aprovada pela responsável, com autorização explícita para publicação desta etapa.
- [x] Typecheck local aprovado após gerar o cliente Prisma, sem conexão ou alteração no banco.
- [ ] CI/Preview da integração: pendente do envio da branch ao GitHub; o acesso conectado recusou escrita (403), o Git local não tem autenticação para push e o navegador não tem sessão iniciada.
- [ ] Merge e publicação em produção confirmados.

Esta publicação não conclui a cobertura de todos os procedimentos e não inclui a proposta posterior de representação interativa da interface. Não executa migrações de banco.

## Manual prático — aulas, provas e certificados (02/12/2026)

- [x] Main d9cbcfe incorporada (PR #271); alterações restritas ao manual, imagens, documentação e testes.
- [x] 27 guias, 226 passos por idioma, cinco idiomas; URLs anteriores preservadas.
- [x] 23 testes da ajuda; 30 capturas revisadas, 104 recortes, coordenadas, hash, rotas e sitemap.
- [x] Lint aprovado; 23 testes da ajuda aprovados na base atual.
- [x] Typecheck da base d9cbcfe concluído com o mesmo tsc --noEmit e heap de 5.120 MB.
- [x] Suíte geral: 1.100 aprovados, zero falhas e um ignorado (1.101 testes). O ajuste do carregador de disciplinas veio da main no PR #271; nenhuma asserção foi removida.
- [ ] Capturas das ações de publicação/encerramento da prova, liberação da nota com data e casos adicionais avançados. Formulários de prova, questões e campos de correção já ilustrados. Não considerar concluída a cobertura visual de todos os procedimentos.
- [ ] Build/Preview externo e revisão visual em computador/celular dos novos capítulos.
- [x] Responsável autorizou a publicação desta etapa em 02/12/2026.
- [ ] CI externo aprovado; envio da branch depende do Git autenticado da responsável (conector sem escrita e Git local sem credenciais).
- [ ] Merge e deployment Production Ready confirmados; a autorização não substitui a conferência do CI/Preview.

## Central de Ajuda — Termos e autorizações (02/12/2026)

- [x] Branch baseada na main cef8ecc; mudanças restritas à ajuda, assets, testes e documentação.
- [x] Teste reproduziu a ausência do guia antes da inclusão; 26 testes da ajuda aprovados após a inclusão.
- [x] Guia nos cinco idiomas, 33 passos por idioma e referência dos nove tipos de pergunta.
- [x] Dez recortes revisados, 16 associações com retângulos, limites de 700 px por recorte e zoom preservado.
- [x] Nomes e texto institucional substituídos nas figuras; sem credenciais, fotos, dados pessoais ou identificações reais nas novas imagens.
- [x] Suíte geral: 1.117 aprovados, zero falhas e um ignorado (1.118 testes).
- [x] Lint aprovado com avisos existentes; tsc --noEmit aprovado com heap local de 5.120 MB.
- [x] Acesso administrativo e controles inspecionados; exemplo preenchido apenas no navegador e descartado sem salvar. Configuração e registro original conferidos após recarregar.
- [ ] Conferência visual de Preview externo em desktop e celular; CI remoto e publicação.

A captura automática do navegador retornou imagens incorretas e não foi usada. As figuras vêm dos prints enviados pela responsável, recortados e revisados. Há instruções para todas as funções da página; capturas próprias dos blocos de pergunta preenchida, polos/vigência, histórico e confirmação de publicação/desativação permanecem pendentes. Não foram criados termos ou cursos nem alterado o fluxo de matrícula para obter imagens.
## Termos e autorizações — períodos letivos (02/12/2026)

- [ ] Confirmar lista anual/semestral de turmas e períodos de matrícula/rematrícula, inclusive futuro sem matrículas, com dados fictícios.
- [ ] Confirmar todos os períodos (nulo), filtros de curso/polo, ausência de duplicados e rejeição de período não disponível na API.
- [ ] Reabrir termo com período antigo indisponível; conferir aviso e exigir escolha explícita antes de nova versão, sem modificar versões publicadas.
- [ ] Conferir cinco idiomas, temas, celular, regressão completa, TypeScript, lint e Preview antes do merge.

## Oferta de migração PHANYX

- [ ] Abrir o link da página inicial e o atalho de Planos e conferir o foco visual na oferta.
- [ ] Validar aprovação, vínculo por CNPJ/e-mail/plano, expiração e reaproveitamento do convite em testes com dados fictícios e API Asaas simulada localmente.
- [ ] Conferir a criação da assinatura mensal com valor inicial promocional, primeiro vencimento após os 60 dias e a transição da 12ª para a 13ª mensalidade com alunos e polos.
- [ ] Conferir migrations, ambiente de produção, execução agendada e limites da integração de cartão antes de habilitar convites reais.

## Matrícula pública IBE — Profetas Menores

- [ ] Conferir calendário de 14/12/2026 a 25/01/2027, turma CV-PM-T01, polo SEDE e oferta de 200 vagas no ambiente de homologação, com registros fictícios.
- [ ] Conferir inscrições até 13/12/2026 às 23h59 no horário de Brasília. Sessões já geradas preservam a validade de 60 minutos. Reservas de sessões pendentes vencem ao fim de 70 minutos ou após expiração/cancelamento informado pelo Asaas. Pagamentos confirmados preservam a vaga até a compensação ou o estorno.
- [ ] Conferir Pix e cartão à vista de R$ 49,90 no Asaas de produção, com valor e sessão corretos. Usar apenas recebimentos reais já efetuados na conta.
- [ ] Verificar a conciliação agendada e pelo botão do caixa quando o webhook não chega. Conferir que uma cobrança recebida gera uma única baixa, mesmo quando a tarefa, o operador e o webhook concorrem. Verificar a recuperação de e-mail pendente.
- [ ] Repetir eventos e simular falha no envio. Conferir três itens na turma de verão, um aluno, uma matrícula, um lançamento, um caixa online fechado com uma entrada e contrato disponível na página de assinatura.
- [ ] Validar o contrato institucional, o acesso do aluno às três disciplinas e a política do IBE para estornos e disputas. A reversão de caixa, o cancelamento contratual e a revogação de acesso seguem a conciliação da secretaria.
- [ ] Publicar o link do curso no domínio do PHANYX após revisão e homologação. Conferir no celular os acessos pelo site do IBE.
- [ ] Em ambiente isolado, preparar um Pix fictício, fechar a aba e usar “Recuperar link do Pix” em outra sessão. Conferir a URL no e-mail de teste, ausência de nova cobrança, resposta genérica para dados divergentes e bloqueio de reenvios simultâneos.

Teste local com PostgreSQL descartável, Asaas simulado e caixa de e-mail de teste. Confirmados Pix, cartão sem parcelamento, rejeição de valor divergente, disputa pela última vaga, reentrega do webhook, recuperação de falha de e-mail, troca de senha, assinatura e acesso aos três módulos. A página e a confirmação foram verificadas em Chromium a 1.440 e 390 px. A turma de produção já tem as três disciplinas de 64 h/a, mas as datas acadêmicas de início e fim ainda precisam ser conferidas antes da divulgação.

### Pix via Open Finance no checkout de Profetas Menores

- [ ] Habilitar Pix de produção na aplicação Pluggy e validar o recebedor com banco, agência, conta com dígito e CPF ou CNPJ do titular. No PHANYX, usar a conta padrão do IBE em BRL com provedor Manual, país Brasil e ambiente Produção. Preencher o campo ID da conta externa no formato `pluggy:<ID do recebedor>` somente após preparar a integração.
- [ ] Publicar `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET` e `PLUGGY_PIX_WEBHOOK_SECRET` como variáveis de servidor. Configurar notificações `payment_request/updated` e `payment_intent/completed` em `/api/financeiro/pluggy/pix/webhook`, com o cabeçalho `x-phanyx-pluggy-secret` igual ao segredo do servidor.
- [ ] Aplicar a migração aditiva autorizada antes de ativar a conta. Em testes isolados, verificar dados bancários divergentes, retorno sem pagamento, crédito confirmado com valor correto, repetição de avisos, ausência de aviso e recebimento fora da instituição.
- [ ] Após aprovação, validar um recebimento real autorizado em produção, do checkout à turma e ao extrato, incluindo taxa do provedor quando aplicável. Verificar o caminho operacional para cancelamento, estorno e pendências antes da expansão a outros checkouts. A recuperação de Pix já pagos pela chave direta continua vinculada ao pedido original.

## Preço integral, matrícula e contrato

- [ ] Aplicar a migração aditiva no banco de Preview antes de iniciar a aplicação e usar alunos e cursos fictícios.
- [ ] Criar e editar cursos nos cinco idiomas e conferir valor integral, desconto percentual e fixo, taxa separada e valor final. Limpar a configuração e conferir o retorno às condições anteriores.
- [ ] Na matrícula administrativa, testar à vista e em mensalidades com diferença de centavos. Conferir parcelas e taxa no financeiro, no contrato enviado para assinatura e na reemissão depois de alterar o preço no curso.
- [ ] No Bacharel, testar curso completo, módulo, disciplinas avulsas e pré-requisitos. Conferir o preço apresentado e a rejeição da cotação desatualizada no servidor.
- [ ] Em Profetas Menores, conferir o preço padrão, o preço configurado e as cobranças Asaas em ambiente de teste. Repetir o webhook após editar o cadastro e verificar valor, contrato, e-mail e ausência de duplicidade.
- [ ] Conferir emissão de contrato e PDF, CI e Preview antes de solicitar autorização para o merge.
- [ ] No cadastro de curso, alternar entre pagamento único e mensalidades. Conferir preço normal, desconto e preço promocional sem somar a taxa separada no resumo do curso. Reabrir um cadastro anterior com duas opções e conferir que ambas continuam disponíveis na matrícula administrativa.


## Recebimentos institucionais — piloto IBE Polos

- [ ] Regressão completa, TypeScript, CI e build na branch; preservar ofertas ativas e cobranças pendentes.
- [ ] Conferir schema/migrações em revisão, sem executar produção antes de aprovação.
- [ ] Após publicação controlada, abrir conta existente do piloto, conferir Asaas, BRL, Produção, titular e identidade; não gerar nova chave nem substituir webhook comercial.
- [ ] Confirmar a conta padrão/selecionada por consulta de leitura. Para carteira diferente, conferir webhook individual e sua entrega antes de emitir cobrança.
- [ ] Conciliar pagamento legítimo existente; conferir matrícula, lançamento, caixa, contrato e reenvio idempotente sem gerar cobrança fictícia.
- [ ] Validar isolamento com dados simulados; revisar checkout acadêmico genérico, conciliação de boleto, caixa multimoeda e demais provedores antes de anunciar cobertura geral.

- [ ] Consulta de produção de 07/12/2026: a conta padrão do IBE está ativa em BRL, com credencial e token salvos; titular sem documento e webhook individual desativado. Antes de liberar a nova rota, comprovar carteira coincidente e informar o documento no cadastro, sem compartilhar chaves. Não alterar os webhooks ou as variáveis comerciais existentes. As colunas de vínculo/identidade ainda não estão aplicadas em produção.

## Contas financeiras — ajuda e metadados (10/12/2026)

- [x] Base main bcc4de8; sem migração nem alteração de conta real.
- [x] Defeito de ativação sem segredo reproduzido antes da correção; validação retorna 400 e não grava parcialmente.
- [x] Nove testes novos; 1.307 aprovações, zero falhas e um ignorado na suíte geral com Chromium disponível.
- [x] Lint aprovado com avisos existentes; imagens, hashes, coordenadas e legendas nos cinco idiomas revisados.
- [x] Verificação de tipos dos três arquivos afetados e dependências aprovada com configuração estendendo o projeto (heap 3.072 MB).
- [ ] Typecheck integral: limite de memória, resultado inconclusivo. Build/CI remoto pendente.
- [ ] Preview visual desktop/celular/temas; navegador remoto não acessou a prévia local.
- [ ] Validação autenticada de conexão/webhook e recebimento real autorizado; não foi criada cobrança nem usado banco de produção nos testes.
- [ ] Push/PR, CI, Preview e aprovação de merge. Conector GitHub recusou escrita com HTTP 403.

## Removedor de Fundo público
- [ ] Abrir sem login em pt-BR, pt-PT, en-US, es-ES e fr-FR. A página mantém tema escuro próprio, independente da preferência do portal interno.
- [ ] Navegar até o envio com Tab, testar arquivo de imagem até 10 MB e recusar arquivo maior sem apagar a edição anterior.
- [ ] Testar varinha mágica e modal de corte, com imagens pequenas e em tela estreita. Conferir que a moldura e o arquivo gerado não excedem os limites da imagem.
- [ ] Com imagem fictícia, verificar PNG/WebP transparentes e JPG com fundo branco. Não consumir créditos nem testar checkout no ambiente público.

## Fluxo acadêmico internacional entre os três portais
- [ ] Em ambiente isolado, secretaria e professor veem a turma fictícia da própria instituição; verifique data civil no Portal do Professor com o navegador num fuso a oeste de UTC.
- [ ] Como aluno de teste, /aluno/dashboard abre Disciplinas da matrícula e /aluno/notas abre o Boletim autenticado. Valor de demonstração do navegador não pode aparecer. Confira também a chamada e o horário registrados.
- [ ] Repita a leitura nos cinco idiomas, nos três temas e em tela estreita. Não tratar esta conferência como validação de todas as telas ou de escalas e regras de aprovação por país.

## Notas nos três portais
- [ ] Conferir a lista administrativa por turma, inclusive a distinção entre nota liberada e retida. A tela não grava; professor autorizado corrige na entrega real.
- [ ] Em banco fictício, o professor salva 16/20 e o aluno vê 16/20. Uma tentativa acima de 20 deve falhar sem persistência; não exibir sucesso sem a resposta de gravação.
- [ ] Com 8/10, 16/20 e uma prova retida, o boletim exibe indicador de 80%, sem revelar a nota retida. Zero registrado e ausência são distintos. Não tomar o indicador como média oficial.
- [ ] Conferir traduções, temas e celular. Não recalcular histórico, aprovação ou emissão de certificados nesta revisão.

## Modelos de documentos — primeira rodada internacional (11/12/2026)

- [x] Associar as variáveis do catálogo a códigos públicos em inglês e verificar equivalência com códigos em português.
- [x] Em ambiente local com dados fictícios, conferir PDF de contrato em EUR nos cinco idiomas, nascimento, matrícula e identificação; verificar rótulos automáticos do PDF.
- [x] Comparar holerites emitidos com os dois conjuntos de códigos e bloquear emissão sem competência; comparar cancelamento e trancamento com códigos nos dois idiomas.
- [x] Conferir histórico com disciplina e horas de aprovação oficiais. Índice acumulado e escola de origem foram informados manualmente para o teste, não calculados.
- [x] Conferir catálogo e ação Copiar no computador e no celular, com os cinco idiomas e os três temas (30 combinações).
- [ ] Ampliar a cobertura por tipo de documento: campos manuais e opcionais, amostras de prévia, rescisão, ASO, férias, formatos e assinaturas; conteúdo livre e cláusulas de textos locais exigem revisão própria. Emissão de folha de pagamento estrangeira não está homologada.
- [ ] Validar o Preview com banco de testes isolado e obter autorização antes de integrar ou publicar.

## Modelos de RH — seleção e moeda (11/12/2026)

- [x] Reproduzir seleção de registro recente inválido antes da correção.
- [x] Reemitir 30 PDFs fictícios de férias, rescisão e ASO, cinco idiomas, com as duas formas das variáveis.
- [x] Conferir bloqueios sem registro, com arquivados/cancelados e com exame de outro tipo.
- [x] Conferir moeda registrada confirmada, bloqueio de campos brasileiros em instituição estrangeira e preservação de BRL no modelo brasileiro.
- [x] Conferir os controles em 30 combinações (cinco idiomas, três temas, desktop e celular).
- [ ] Validar Vercel e o fluxo autenticado somente em ambiente com banco isolado; obter autorização antes de publicar. Esta alteração não homologa legislação trabalhista ou folha de pagamento estrangeiras.
