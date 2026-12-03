# Guia de Termos e autorizações — 02/12/2026

## Conteúdo e origem

Base: main cef8ecc (PR #275). Branch: docs/ajuda-termos-autorizacoes-20261202. A ausência do artigo foi reproduzida pelo teste antes da mudança. Inclusão autorizada pela responsável. Ainda não publicado.

O artigo fica em Área administrativa → Implantação inicial → Termos e autorizações. Seu caminho no sistema é menu lateral esquerdo → Configurações → Termos e autorizações, em /admin/configuracoes/matriculas/termos-autorizacoes. A rota pública em português é /ajuda/pt-br/termos-e-autorizacoes. Busca, sitemap e troca de idioma usam os mecanismos existentes; URLs antigas foram preservadas.

São 33 passos por idioma, em pt-br, pt-pt, en, es e fr. Há referência dos nove tipos de pergunta. A redação cobre configuração, nome e conteúdo, controles de formatação e zoom, perguntas/opções/obrigatoriedade/ordenação, público, contextos, cursos, polos, período, vigência, duas prévias, rascunhos, publicação, desativação, fechamento, versões e recuperação de erros.

Fontes conferidas: page.tsx, MelhoriasTermos.tsx e ConteudoTermo.tsx da página administrativa; lib/termos-matricula/{textos-admin,validacao,cadastro,aplicabilidade}; APIs de cadastro e edição em app/api/admin/termos-matricula. Nenhum desses fluxos funcionais foi alterado.

## Limites factuais preservados

- Habilitar módulo e Salvar configuração não alteram o fluxo de matrícula nesta etapa.
- O nome de um termo existente é fixo. Cada salvamento gera outra versão, inclusive rascunhos.
- Publicar exige versão salva, conteúdo, aplicabilidade e ao menos uma pergunta; campos Anexo/Assinatura não são oferecidos.
- Escolha única/múltipla exigem 2–50 opções distintas não vazias, de até 300 caracteres; limite de 100 perguntas e 2.000 caracteres por pergunta.
- Todos (sem filtro) limpa as seleções. Pesquisar não seleciona nem cria cursos/polos.
- Pelo menos Matrícula ou Rematrícula precisa estar selecionada; fim de vigência não pode anteceder o início.
- Prévia do formulário não grava respostas. A prévia A4 não é o PDF final e sua assinatura é simulada.
- Desativar não apaga o histórico. Consultar versão anterior não a restaura.

## Imagens e privacidade

O exemplo introdutório combina um documento A4 fictício com uma captura do componente real `app/assinatura/[token]/page.tsx`, renderizado localmente com respostas simuladas. O recorte mostra a opção negativa, a assinatura digitada e o botão de assinatura. Os nomes são fictícios, e os campos de identificação ficam fora da imagem. A captura ensina o fluxo de contratos com anexo interativo. A prévia do termo permanece uma simulação.

Dez JPEGs recortados dos prints enviados pela responsável, com 16 associações anotadas. terms-screenshots.json registra dimensões, hash e tratamento; terms-figures.json guarda passo, recorte, retângulos e descrições em cinco idiomas. Cada recorte mostrado tem largura até 700 px. Não se distribuem as imagens originais com identificação institucional ou barras de navegação do computador.

Na figura de cursos, os nomes de origem foram substituídos por Administração e Direito. Nas duas prévias, o parágrafo de origem foi substituído por texto claramente fictício da Universidade Horizonte. Não há vínculo com uma universidade real; os controles da interface foram preservados. Demais recortes mostram apenas controles. Todos os dez recortes foram inspecionados visualmente antes do registro dos hashes de revisão.

A sessão administrativa foi usada para conferir os controles e preencher temporariamente nome, conteúdo e uma pergunta fictícios, sem salvar, publicar ou alterar configuração. Após recarregar, a edição temporária foi descartada e o estado original foi conferido. Nenhuma credencial consta dos arquivos. As capturas automáticas retornaram imagens incorretas e foram descartadas, sem entrar no pacote.

Faltam capturas próprias de perguntas preenchidas, polos/vigência, histórico e confirmações. Essas funções estão explicadas por texto e conferidas no código; não declarar homologação ponta a ponta nem cobertura visual completa apenas por existirem 16 figuras.

## Validação e entrega

- 26 testes específicos da ajuda aprovados, incluindo três para este guia.
- Suíte geral: 1.117 aprovados, zero falhas, um ignorado (1.118 testes); CI=1 com Chromium local extraído para testes.
- Lint aprovado com avisos existentes. Typecheck aprovado: tsc --noEmit com heap de 5.120 MB.
- Integridade de assets, hashes, recortes, destaques, rotas, cinco idiomas, sitemap e links em outra guia verificados.
- Preview externo em desktop/celular, CI remoto e publicação pendentes do envio ao GitHub. O acesso conectado não permite escrita e o Git deste ambiente não possui credenciais de push; a entrega usa bundle e script para o Git autenticado da responsável.

Não há migração nem alteração de dados. Reversão por revert do merge desta etapa e publicação da reversão pelo fluxo normal.
