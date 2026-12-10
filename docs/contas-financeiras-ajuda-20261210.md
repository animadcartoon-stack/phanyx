# Contas financeiras e ajuda — 10/12/2026

Base: main bcc4de812b5c2b155bb88ed4af491f60040f268b (PR #289).

## Resultado

- O guia Configurações → Contas financeiras conserva a URL e passa de três orientações genéricas para 30 passos por idioma, em pt-BR, pt-PT, inglês, espanhol e francês.
- 24 recortes dos formulários enviados ilustram os campos e as opções, com zoom, destaques, dimensões e hashes verificados. São sete fontes com campos vazios; o print da conta real não é publicado. As imagens estão em português do Brasil; as instruções e legendas são localizadas.
- Cada cartão passa a mostrar ID interno, cadastro em, última atualização e fuso. Usa createdAt e updatedAt já existentes, sem migração ou retropreenchimento. O fuso vem da configuração da própria instituição, com UTC como alternativa para ausência ou valor inválido.
- Cadastro novo agora retorna 400 com orientação ao tentar ativar integração sem credencial ou webhook sem segredo. Antes salvava com 201 e desligava silenciosamente a opção. A regra de edição já rejeitava esses casos e foi preservada.

## Significado das datas

Cadastro é a criação do registro no PHANYX, não a abertura da conta bancária ou o momento exato de ativação da integração. A última atualização é updatedAt do registro; consultas de verificação, mudança da conta padrão e outras operações técnicas podem atualizá-lo. Nenhum histórico de ativação foi inventado. Datas incluem segundos e o fuso está visível; reabra/recarregue a lista para obter alterações feitas em outro momento.

## Evidências

- O teste novo do cadastro reproduziu o defeito antes da correção (esperado 400, recebido 201).
- 79 testes financeiros específicos aprovados antes da adição do teste de renderização; nove testes novos de API, metadados e ajuda aprovados.
- Suíte geral final: 1.308 testes, 1.307 aprovados, zero falhas, um ignorado. Comando: CHROME_EXECUTABLE_PATH=/tmp/chromium npm run test:regressao. A primeira execução usou um launcher Chromium sem binário e teve oito falhas de ambiente; a execução com Chromium 149 disponível passou sem mudar testes.
- npm run lint aprovado, com avisos preexistentes.
- Typecheck integral inconclusivo por memória: heap de 6.144 MB e 5.120 MB encerrado pelo ambiente (137); 4.096 MB atingiu limite do V8. Verificação de tipos limitada aos três arquivos TypeScript afetados e suas dependências com tsconfig estendendo o projeto, heap de 3.072 MB: resultado registrado no checklist. Não apresentar o typecheck integral como aprovado.
- Hash, coordenadas, dimensões e presença das 24 figuras nos cinco idiomas conferidos pelos testes. A revisão das imagens foi realizada localmente; não equivale a teste visual de Preview do aplicativo.

## Limites da auditoria funcional

API e fluxos financeiros foram testados com dados fictícios, Prisma simulado e sem rede real. A consulta de conexão, roteamento de conta, preservação de credenciais, identificação de carteira, webhook e histórico têm testes existentes pertinentes aprovados. Não foi executado pagamento nem alteração de conta real.

O navegador do ambiente publicado redirecionou para login. O navegador remoto não acessou localhost da prévia. Assim, permanecem pendentes conferência autenticada, desktop/celular/temas em Preview e prova de emissão/recebimento/baixa de uma operação autorizada. O último print enviado mostra integração ativa, credencial configurada, webhook desativado e conexão não verificada; não permite inferir ID nem data/hora de criação.

A leitura do código confirma que cadastrar conta, banco ou moeda não habilita por si só processamento automático. O roteamento automático implementado usa Asaas/BRL e respeita conta/instituição, identidade verificada e as proteções de vínculos históricos. Não trocar chaves globais, ambiente de produção, conta padrão ou webhook real para obter capturas ou fazer testes.

## Publicação e reversão

O conector GitHub recusou criar branch com HTTP 403 (Resource not accessible by integration); o Git local não tem credenciais de push. Nenhum merge ou deploy foi realizado. A entrega inclui instalador Node com bundle Git para criar um worktree isolado baseado nesta main. CI, build/Preview e aprovação de merge continuam necessários conforme AGENTS.md.

Reversão: reverter o commit desta entrega antes do merge ou via PR posterior. Não há migração ou transformação de dados a desfazer; os registros existentes conservam seus IDs e datas originais.
