# PHANYX — Migração automática 60 dias grátis + 70% por 12 mensalidades
## Situação e segurança
Motor puro de cálculo testado neste pacote; **ainda NÃO integra o fluxo de adesão nem faz cobranças**. Não libere promoção em produção com esta base isolada.

Arquivos do repositório que precisam ser integrados: app/adesao/page.tsx; app/api/adesao/criar/route.ts; prisma/schema.prisma; lib/recalcular-assinatura-phanyx.ts; lib/asaas.ts; app/api/asaas/webhook/route.ts; eventual segundo webhook app/api/webhooks/asaas/route.ts; rotas Master para aprovação; agendamento de conciliação.

## Fluxo seguro obrigatório
1. Instituição solicita migração indicando CNPJ, fornecedor e comprovante sem dados de alunos. Solicitação PENDENTE: **nenhum desconto** e nenhuma alegação de aprovação.
2. Master autorizado confere e APROVA (registrando autor, data, documentação e idempotency key); recusas ficam registradas.
3. Se a adesão ainda não ocorreu, enviar convite exclusivo, assinado, de uso único e com vencimento. O cadastro deve validar a aprovação no servidor, jamais confiar em flag enviada pelo browser.
4. Se já existe assinatura, a aprovação deve ocorrer antes de emitir a primeira cobrança e a alteração no Asaas precisa ser confirmada. É indispensável distinguir cobranças futuras de pendentes já geradas.
5. Manter os 60 dias sem cobrança e criar a assinatura mensal com primeiro vencimento após trial. O Asaas cria cobranças antecipadamente (documenta até 40 dias antes do vencimento, configurável).
6. Cobrar 30% do valor regular para as 12 primeiras mensalidades que vencerem após o teste, sobre os componentes recorrentes elegíveis expressamente definidos no contrato. Para outras componentes manter o valor integral.
7. Antes da geração da 13ª cobrança, retornar 100% do valor elegível, evitando modificar cobranças pagas, vencidas ou já emitidas para períodos promocionais. Detectar cada `PAYMENT_CREATED` pelo ID de assinatura + vencimento, e conciliar em job com idempotência, incluindo falta/reordenação de webhooks.
8. Se a API Asaas falhar, NÃO marcar sucesso local; registrar pendência e alerta para o financeiro. Nenhuma alteração automática sem aprovação da promoção.
9. Registrar e disponibilizar ao cliente contrato com data exata de término, bases do desconto, valor estimado pós-promoção e aviso prévio antes da 13ª cobrança.
10. Implementar e testar no Asaas Sandbox, incluindo cartão tokenizado, boleto e PIX suportado pela conta, mudança de alunos/polos, cancelamento, webhook repetido, atualizações antecipadas, fraude/duplicidade de CNPJ e passagens de ano.

## O ponto técnico mais importante
Não basta armazenar '70% por 12 meses' no CRM. O cálculo do preço regular em `lib/recalcular-assinatura-phanyx.ts` deve ser compartilhado pelo caminho de assinatura e pelo reconciliador Asaas; caso contrário um recálculo por alunos/polos apagará o desconto.

Asaas: `PUT /v3/subscriptions/{id}` geralmente altera próximas cobranças; `updatePendingPayments: true` pode alterar também cobranças pendentes. Só usar essa opção após identificar se a cobrança pendente pertence ao período promocional. Para cartão de crédito, atualização de valor pode exigir tokenização.

## Limitação desta entrega
Este pacote valida o calendário e a matemática. **Não há conexão Asaas implementada, nenhum schema alterado, nenhum email disparado nem deploy.** A próxima etapa exige integrar os fluxos existentes no repositório e testes ponta a ponta no Sandbox, antes de habilitar pagamentos reais.

Fontes oficiais Asaas:
https://docs.asaas.com/reference/atualizar-assinatura-existente
https://docs.asaas.com/docs/faq-assinaturas
https://docs.asaas.com/docs/eventos-para-assinaturas
