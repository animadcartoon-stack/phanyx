# PHANYX — Etapa 5: executor Asaas **Sandbox**, cron e proteção do recálculo

## Estado real desta entrega

Implementa código executável para o **Asaas Sandbox**, com execução bloqueada para Asaas de produção. NÃO é lançamento final e não houve teste com credenciais reais. A transição para produção exige homologação ponta a ponta, migrações no banco **de homologação**, revisão dos webhooks e da cobrança com cartão, Pix e boleto.

- Homologação exige três flags no ambiente **de testes** (sem reutilizar banco de produção): `PHANYX_MIGRACAO_ASAAS_EXECUCAO=sandbox`, `ASAAS_ENV=sandbox`, `PHANYX_MIGRACAO_BANCO_HOMOLOGACAO=confirmado`. A quarta checagem recusa `ASAAS_BASE_URL` que não seja o host oficial sandbox.
- Cron autentica `Authorization: Bearer <CRON_SECRET>` antes de consultar banco; roda diariamente no projeto, mas é no-op sem todas as flags.
- Master analisa e aprova evidência. **Ativar no Sandbox** exige CNPJ+e-mail correspondentes à adesão existente, vínculo com assinatura mensal e escolha explícita dos componentes elegíveis (base, alunos, polos).
- Executor adquire lease por solicitação, consulta assinatura e cobraças de `GET /subscriptions/{id}/payments` com paginação, checa assinaturas/cliente/vencimentos/ciclos e concilia a cobrança individual `PUT /payments/{id}` quando PENDING. Atualiza apenas próximas cobranças `PUT /subscriptions/{id}` com `updatePendingPayments:false`.
- O recálculo normal é impedido de enviar preço integral ao Asaas durante uma promoção `ATIVA`.
- Pagamentos já pagos não são alterados. Divergências históricas bloqueiam a atualização e exigem análise de um responsável. O sistema registra erros e os retorna como alertas técnicos.
- A primeira cobrança promocional é ajustada durante a ativação; por segurança, essa etapa exige que faltem mais de 7 dias para o primeiro vencimento. Não garante automaticamente que cobranças com cartão já processadas possam ser corrigidas.
- 12 mensalidades promocionais após os 60 dias gratuitos e valor integral a partir da 13ª; **não** significa alterar contratos por data de calendário em vez de ciclo.

## Segurança e limites que ainda devem ser validados

1. Não aplicar a migration em Neon de produção. Usar **branch Neon de testes** e Asaas Sandbox independentes. Nunca colocar chaves API em conversa ou commits.
2. Validar integração real ponta a ponta com pagamentos antecipados (Asaas pode criar até 40 dias antes), mudanças de alunos/polos, inadimplência, cancelamento, falhas e reprocessamentos. Conferir aviso prévio de fim de promoção e exibição no painel institucional.
3. Rever evento `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_CONFIRMED` e `PAYMENT_RECEIVED` e desenvolver estratégia confiável para promover imediatamente conciliação em casos críticos. Esta entrega usa conciliação programada, não integra webhooks de imediato.
4. Atualizações de cartão por API podem exigir tokenização habilitada. Confirmar em Sandbox.
5. Execução de cron em lotes de 5 requer monitoramento e eventual fila/paginação se crescer a quantidade de instituições. Falhas HTTP 503 devem alertar equipe. Não considerar concluído só porque o código passou em testes estruturais.
6. A ativação exige uma adesão já criada no sistema, com CNPJ e e-mail aprovados. Integração do convite promocional à adesão pública ainda pode ser aprimorada.
7. Mesmo que seja validada tecnicamente no Sandbox, não ativar produção sem revisão da lógica de cobertura de históricos e carga real da cobrança recorrente.

## Testes locais

`node --test tests/regras-migracao.test.cjs tests/registro-migracao-phanyx.test.cjs tests/master-migracoes-estrutura.test.cjs tests/planejar-cobrancas-migracao.test.cjs tests/asaas-automatico-estrutura.test.cjs tests/asaas-automatico-mock.test.cjs`

`npx --no-install prisma validate --schema prisma/schema.prisma` e `npx --no-install prisma generate --schema prisma/schema.prisma` com variáveis de teste (não credenciais reais). `node --max-old-space-size=8192 .\node_modules\typescript\bin\tsc --noEmit` e `npx --no-install eslint` nas rotas envolvidas.

Documentação oficial Asaas: https://docs.asaas.com/reference/atualizar-assinatura-existente ; https://docs.asaas.com/reference/listar-cobrancas-de-uma-assinatura ; https://docs.asaas.com/docs/faq-assinaturas
