# Etapa 4C2B1 — núcleo interno de efetivação (não liberado)

A proposta registrada continua sendo apenas uma proposta. Nenhuma rota, botão, tarefa agendada ou webhook chama `efetivarAcordoInterno`. A migração exige revisão separada; não executá-la pelo aplicador. A migração estende o CHECK da proposta para o estado EFETIVADO com operador e data, sem modificar valores nem registros existentes. Os vínculos têm FKs com instituição, restrição de exclusão e unicidade da origem e das novas parcelas.

## Escopo inicial conservador do núcleo

- BRL confirmado; mensalidades da mesma matrícula ativa e do mesmo polo; sem pagamento, caixa ou cobrança bancária vinculados, sem acordo anterior. A proposta é recalculada a partir dos lançamentos, da versão e da chave SHA-256; saldo, parcelas e datas são verificados. Não alterar proposta antiga para caber na regra.
- Dentro da transação serializável: bloquear acordo, matrícula e lançamentos; mudar as origens para CANCELADO sem alterar valores; manter vínculo permanente; criar entrada e parcelas pendentes tipo OUTRO com moeda BRL e vínculo à matrícula; registrar operador e histórico; confirmar acordo. Repetição do mesmo acordo efetivado não cria parcelas. Divergência gera erro e rollback pela transação do Prisma. Entrada é obrigação, não dinheiro recebido. As parcelas OUTRO não participam da geração de mensalidades nem de descontos de pontualidade automaticamente.
- Não criar pagamento, caixa, boleto ou chamada externa. Não presumir autorização por salvar proposta. Não há alteração no Asaas. A etapa não contempla dívidas parcialmente pagas, moedas não homologadas, várias matrículas, renegociação de renegociação, estorno ou rescisão de acordo.

## Bloqueios antes de disponibilizar a execução

1. Relatórios: `app/api/admin/financeiro/relatorios/route.ts` soma `valorFinal` de todos os lançamentos inclusive cancelados. Adaptar total lançado e exibição de origens renegociadas (sem suprimir pagamentos históricos). Outros painéis, contratos e extratos precisam reconhecer a origem e as parcelas sem duplicar valores.
2. Proteger revisão de contratação, cancelamento/restauração/transferência e demais rotas de atualização ou exclusão: não recriar dívidas substituídas, nem apagar a trilha. A geração mensal atual encontra inclusive lançamentos cancelados no mês original; preservar esse comportamento. Avaliar efeito de cancelamento da matrícula sobre parcelas OUTRO.
3. Acordar política de inadimplência, comissão de primeira mensalidade, descontos/encargos de parcelas renegociadas e integração com contas financeiras. Confirmar baixa manual com moeda do pagamento/caixa e conciliação. Boleto atual aceita mensalidades, não parcelas OUTRO; não anunciar boleto para acordo.
4. Expor listagem, revalidação e confirmação explícita com operador autenticado, permissões/escopo de polo/plano e cinco idiomas, sem popups nativos. A tela atual permanece somente proposta. Validar os três temas e portal do aluno. Não reutilizar `OUTRO` como regra genérica de renegociação: usar o vínculo.
5. Homologar transação real, concorrência entre acordos/recebimentos/cancelamentos, rollback, constraints e históricos em PostgreSQL isolado. Testes locais desta entrega usam núcleo puro, revisão estática e cliente simulado, não provam integração real nem produção. Não habilitar rota antes desses passos.
