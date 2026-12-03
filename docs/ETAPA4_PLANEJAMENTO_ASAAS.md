# PHANYX — Etapa 4: planejamento de cobranças no Asaas (SEM chamadas externas)

Este módulo **não realiza cobrança, não atualiza assinaturas, não acessa banco ou Asaas e não realiza alterações em produção**. Prepara uma lista de ações que um reconciliador autenticado e idempotente, ainda não implementado, poderá avaliar no Sandbox.

## Pré-requisitos

- SolicitacaoMigracaoPhanyx deve estar **ATIVA** (APROVADA não basta), com comprovante, aprovador, vínculo à AssinaturaPhanyx e primeiro vencimento após o teste gratuito.
- `itensElegiveis` deve ter `base`, `alunos`, `polos` explicitamente configurados como booleanos por contrato. A omissão **bloqueia** o cálculo.
- Serviço autenticado deverá fornecer valores **em centavos** por componente e lista completa de cobranças da **mesma** assinatura no Asaas. O motor não verifica por si mesmo a legitimidade de fontes ou a titularidade do CNPJ.
- `primeiraCobrancaEm` precisa ser a data civil do primeiro vencimento após os 60 dias, formato `YYYY-MM-DD`; o motor exige coincidência com os vencimentos mensais esperados.

## Ações produzidas (não executadas)

- `ALTERAR_COBRANCA_PENDENTE`: apenas para cobrança PENDING, do mesmo ciclo/assinatura, com valor divergente; **não altera pagamentos pagos/confirmados/recebidos**.
- `AJUSTAR_PROXIMAS_COBRANCAS_ASSINATURA`: atualiza conceitualmente o valor das cobranças seguintes, sempre com `updatePendingPayments:false` para não mudar faturas de períodos diferentes.
- Qualquer pagamento pago com preço divergente, cobrança não editável, vencimento fora do calendário, pagamento de outra assinatura, lacuna de ciclos, múltiplos pagamentos para mesmo vencimento ou inconsistência cadastral **bloqueia todas as ações**, exigindo análise humana.
- Da 1ª à 12ª mensalidade elegível, desconto de 70% no conjunto contratado. Da 13ª em diante, valor normal; variações por alunos e polos são recalculadas a cada conciliação.

## Pendências obrigatórias ANTES de ativar a cobrança automática

1. Validar no Master a autenticidade da documentação e o CNPJ do contratante, gerar convite único protegido e vincular a assinatura — sem aceitar aprovação por parâmetro do navegador.
2. Aplicar a migração Prisma somente em homologação; testar histórico e acesso Master. Há dependência de banco que **ainda não foi aplicada**.
3. Criar serviço autenticado para carregar a lista completa da assinatura Asaas com paginação, verificar eventos idempotentes e converter reais em centavos; não confiar em dados remetidos pelo usuário.
4. Integrar o serviço às rotas de adesão, recálculo de alunos/polos e scheduler antes da janela de geração das cobranças.
5. Controlar webhooks `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_CONFIRMED` e `PAYMENT_RECEIVED`; guardar ID do evento/ID da cobrança e número do ciclo com unicidade.
6. O Asaas pode gerar cobranças **40 dias antes** do vencimento (configurável 14 ou 7); conciliar cobranças já geradas e mudanças de valores antes de cobrar.
7. Para **cartão de crédito**, a atualização de valor pode exigir tokenização na conta; validar no Asaas Sandbox antes de ativar.
8. Adicionar alerta à equipe quando houver erro de sincronização ou divergência; nunca confirmar atualização local antes de resposta bem-sucedida do Asaas e posterior reconciliação.
9. Fazer testes ponta a ponta no **Asaas Sandbox** com cartão, Pix, boleto, cancelamento, reembolso, falha de webhook, mudança de plano, promoção terminando, atualização duplicada e reprocessamento.
10. Somente após homologação, revisar a publicação da oferta comercial e liberar a automação em produção por configuração protegida.

## Segurança

Este pacote não toca `lib/asaas.ts`, `lib/recalcular-assinatura-phanyx.ts`, `prisma/schema.prisma`, APIs, webhooks, crons ou `vercel.json`. Não execute `migrate deploy`, `migrate dev`, `db push` ou comandos reais Asaas nesta etapa. Mantenha o trabalho na branch privada e não faça merge.

Documentação Asaas consultada: https://docs.asaas.com/docs/faq-assinaturas ; https://docs.asaas.com/reference/atualizar-assinatura-existente ; https://docs.asaas.com/reference/listar-cobrancas-de-uma-assinatura .
