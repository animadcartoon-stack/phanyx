# PHANYX — Etapa 7: adaptação para Asaas de produção (desativada por padrão)

**Este patch de código NÃO acessa contas ou bancos, NÃO migra o Neon, NÃO troca a chave Asaas e NÃO ativa cobranças automaticamente ao instalar.**

## Funcionamento

- Preserva a integração Asaas existente (`ASAAS_API_KEY`, `ASAAS_ENV`, `ASAAS_BASE_URL`). Não troca a chave do usuário nem configura uma conta nova.
- Mantém suporte Sandbox sem interferir no comportamento anterior. Produção requer todas estas condições:
  1. `VERCEL_ENV=production` (Vercel define automaticamente nos deployments de produção);
  2. `ASAAS_ENV=production` e host oficial `https://api.asaas.com/v3` (se `ASAAS_BASE_URL` estiver definido, deve ser exatamente esse);
  3. `PHANYX_MIGRACAO_ASAAS_EXECUCAO=production`;
  4. `PHANYX_MIGRACAO_PRODUCAO_APROVADA=CONFIRMO_OPERACOES_REAIS`.
- **Não configure os dois últimos campos até homologação e autorização explícita de operações em cobranças reais.** Nenhuma credencial nova do Asaas é necessária.
- A seleção de quais instituições recebem a promoção continua feita no painel Master: aprovação com evidência + ativação vinculada a assinatura, CNPJ, e-mail, componentes elegíveis e 1º vencimento.
- O cron já configurado no `vercel.json` roda a verificação de promoções com status `ATIVA`. Quando as flags estão ausentes, retorna `habilitado:false` e NÃO acessa cobranças.
- Cobranças geradas são conciliadas individualmente (`PUT /payments/{id}` apenas para `PENDING`); a assinatura é ajustada para cobranças futuras (`PUT /subscriptions/{id}` com `updatePendingPayments:false`). Ciclos 1-12 possuem desconto, ciclo 13+ integral.
- Pagamentos recebidos não são modificados. Divergências sinalizam falha para revisão humana.

## Antes de habilitar em produção (obrigatório)

1. Conferir que **as migrations** `20261203120000_solicitacao_migracao_phanyx` e `20261203203000_migracao_asaas_controle` estão prontas para aplicar no **Neon de produção**, sem migrações anteriores pendentes. Executar backup e verificar o plano antes de `prisma migrate deploy`. O laboratório isolado validado não equivale ao Neon de produção.
2. Rever em produção os webhooks, retentativas, divergências de histórico, geração antecipada de cobranças, aviso prévio ao cliente e, para cartão, a tokenização exigida pelo Asaas para mudança de valor.
3. Verificar que o cálculo das mensalidades normais da rede não reescreve os valores promocionais. Testar inclusão/exclusão de alunos e unidades.
4. Fazer teste controlado com uma instituição própria **de teste**, explicitamente autorizada a receber alterações de cobrança reais, sem usar cliente existente não autorizado. Observar a primeira cobrança, a 12ª e a 13ª, inclusive vencimentos já gerados.
5. Só depois habilitar as duas flags de produção, com monitoração do cron e plano de reversão (retirar `PHANYX_MIGRACAO_ASAAS_EXECUCAO` para desativar novas alterações; NÃO reverte valores já modificados).

## Testes locais (sem rede)

`node --test tests/asaas-producao-gates.test.cjs tests/asaas-producao-mock.test.cjs tests/asaas-automatico-mock.test.cjs tests/asaas-ciclo13-persistencia.test.cjs`

`node --max-old-space-size=8192 .\node_modules\typescript\bin\tsc --noEmit`

`npx --no-install eslint lib/migracao/asaas-automatico.ts app/api/internal/financeiro/migracao-asaas/processar/route.ts app/api/master/migracoes/[id]/ativar/route.ts app/master/migracoes/page.tsx`

## Observações

- O cron tem processamento limitado por execução; monitorar escala e alertas.
- A rotina de produção permanece desligada até a liberação descrita acima.
- Todo código deve ser revisado como mudança financeira sensível antes do merge.
- Documentação: https://docs.asaas.com/reference/atualizar-assinatura-existente e https://docs.asaas.com/reference/atualizar-cobranca-existente
