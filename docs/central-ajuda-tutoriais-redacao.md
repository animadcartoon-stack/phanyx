# Manual prático — aulas, provas e certificados

Atualização: 02/12/2026. Integrado à versão de trabalho; **não publicado**.

## Conteúdo integrado

- 27 guias novos ou ampliados, com 226 passos por idioma: português do Brasil, português europeu, inglês, espanhol e francês.
- Editor de certificados com índice e 15 capítulos: modelos/limites, papel, biblioteca, textos, variáveis, disciplinas, imagens, formas, pontos, efeitos, camadas, navegação, prévia, salvamento/publicação e uso pelo curso.
- Professor: criação de aula, cópia do link, duração mínima, criação de prova, alternativas, discursivas/dissertativas, publicação e correção. Índices e listagem de materiais conectam os capítulos.
- Títulos e URLs dos guias anteriores preservados. Novos capítulos entram na busca, nos menus da ajuda e no sitemap pelos mecanismos existentes.
- 30 capturas reais revisadas, com exemplos fictícios, originam 104 recortes anotados em 26 guias, além da imagem existente de materiais. O campo mostrado acompanha o passo correspondente; metadados registram hash, dimensões, recorte e retângulos.
- Capturas de procedimento aproveitam a largura do recorte (até 700 px nesta seleção), sem o limite de 400 px usado nos prints de menu. O visualizador mantém o zoom existente por roda, botões e teclado.

## Limites desta etapa

A redação dos 27 guias foi integrada. Isso **não significa que todos os procedimentos estejam ilustrados**. Ainda faltam capturas próprias de:

- Ação de publicar uma prova em rascunho, confirmação de encerramento e liberação da nota com data. O formulário inicial, as questões e os campos de correção já têm capturas revisadas. Não criar provas ou alterar estados em produção apenas para completar esses prints.
- Manipulação de tangentes e segmentos, edição de todos os casos de formas/imagens e aplicação das operações completas de camadas/alinhamento. Menus, campos e opções abertos já estão ilustrados.
- Fluxo completo de emissão com dados de demonstração; modalidade do curso já ilustrada.

Não substituir essas capturas por uma imagem genérica de outro fluxo. Capturas brasileiras têm legenda de exemplo; os demais idiomas mantêm a indicação de origem da imagem. Não foram criadas aulas/provas/modelos nem emitidos documentos em produção para obter os prints.

## Verificação em 02/12/2026

Base incorporada: `origin/main` em `01592b9` (PR #270). Mudanças do produto entre 25/11 e essa base preservadas.

- 23 testes da Central de Ajuda aprovados. A ausência dos capítulos e a orientação incorreta de Nova prova foram reproduzidas antes da correção.
- 30 arquivos de imagem com hash e dimensões conferidos; retângulos e recortes validados; passos, traduções, rotas e sitemap verificados.
- A cobertura anterior de 830 versões com prints de navegação foi preservada. As 21 páginas novas acrescentam 105 versões com esse recurso.
- Lint aprovado com avisos preexistentes. Typecheck aprovado na base final 01592b9: node --max-old-space-size=5120 node_modules/typescript/bin/tsc --noEmit, código zero. As tentativas anteriores com heaps de 6.144/4.096 MB terminaram por memória; o ajuste de heap não altera as verificações do compilador.
- Suíte geral: 1.093 aprovações, quatro falhas e um teste ignorado (1.098 testes). As quatro falhas reproduzem-se numa worktree limpa de `01592b9`, em `tests/disciplinas-cursos-ativos.test.cjs`: o carregador de teste não resolve `@/lib/academico/vincular-disciplina-grade`. Nenhuma asserção foi removida ou afrouxada.
- Dependências ausentes no ambiente e executável Chromium foram ajustados somente na instalação local de testes; `package.json` e lock não alterados.
- Build/Preview externo e conferência visual desta integração ainda pendentes. Não declarar homologação visual por testes de HTML ou coordenadas.
- Novo acesso administrativo seguro confirmado. Quinze novas capturas feitas com exemplos fictícios e sem salvar, publicar ou emitir. Ao final, o editor foi recarregado: confirmados os quatro campos originais e o rascunho original. Os exemplos temporários foram descartados. Acesso docente confirmado. Seis capturas revisadas mostram formulários de prova/questões e campos fictícios de correção. Nenhuma prova ou questão criada; estado/quantidade original e nota/comentário originais conferidos depois de descartar os exemplos. Candidatos com perfil ou respostas não foram incluídos.

O menu Baixar do editor de certificados ainda retorna aviso de desenvolvimento nos quatro formatos. O manual informa essa limitação; o recurso de exportação não foi implementado neste trabalho.

## Prévia de leitura

O ZIP de revisão tem 135 páginas (27 guias × cinco idiomas), os assets necessários e um índice local. Não precisa de login. Os links dos novos capítulos e a troca de idioma abrem arquivos da prévia; outros links e a busca usam o site publicado. Integridade do ZIP e existência dos arquivos/links locais verificadas; isso não substitui o Preview externo.

Envio automático ao GitHub não concluído: Git local sem autenticação e conector com resposta 403, “Resource not accessible by integration”, ao criar a branch. A entrega inclui bundle para envio pelo fluxo PowerShell já utilizado pela responsável.
