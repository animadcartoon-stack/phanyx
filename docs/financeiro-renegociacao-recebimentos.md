# Proteções dos recebimentos de renegociação (4C2B3A)

- Entrada e parcelas vinculadas a acordo efetivado permanecem com os valores aceitos. Não recebem novamente juros, multa ou desconto gerais ou ajustes manuais.
- Origem ou vínculo inconsistente não permite baixa; parcelas canceladas também não recebem.
- Rotina de status revalida valores e pagamentos BRL, altera somente o status com controle de versão; divergências exigem conferência. Atualizações em massa excluem vínculos de renegociação.
- Baixa manual de parcela vinculada exige matrícula ativa e caixa manual BRL explícito, novamente conferido e travado na transação. Pagamento e movimento recebem BRL; não altera registros históricos nem regras de caixa de cobranças comuns.
- Não existe rota de efetivação nesta entrega. Nenhuma migração. Não habilita boleto de acordo, não define regra nova de bloqueio acadêmico por parcelas negociadas, não altera o portal do aluno. Política de inadimplência acadêmica, cancelamento de matrícula, conciliação, disponibilidade real de caixa BRL, interface e homologação PostgreSQL continuam pendentes.
