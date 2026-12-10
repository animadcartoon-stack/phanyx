# Núcleo financeiro multimoeda — base consolidada

Esta entrega integra a estrutura anteriormente isolada à main atual, acrescentando campos anuláveis (sem backfill, sem conversão) e o núcleo de cálculo exato, separação por moeda e parcelamento. O código não ativa cobranças internacionais e não altera rotinas de produção existentes. Não configure USD/EUR para operações reais antes da homologação dos fluxos.

## Regras da próxima integração
- Instituição: moeda padrão explicitamente confirmada; polo e curso podem sobrescrever conforme política. País sugere, não impõe a moeda.
- Matrícula e contrato congelam moeda do curso no ato da contratação; mudança de configuração não altera contratos existentes.
- Lançamento, pagamento, caixa, movimento e cobrança herdam moeda congelada e rejeitam divergência. Somente somar dentro da mesma moeda. Registros desconhecidos permanecem sem classificação até revisão.
- A migração preserva valores, credenciais, registros históricos e o checkout IBE BRL. Não executa conversão e não define BRL automaticamente.
- O núcleo usa bigint em unidades mínimas e respeita moedas sem casas decimais (JPY) e com três casas (KWD). Os campos monetários legados Float/Decimal ainda exigem revisão antes de ativar essas moedas.
- Não confundir assinatura comercial PHANYX com pagamentos acadêmicos. Integração Asaas existente permanece BRL; outros provedores dependem de homologação e credenciais próprias da instituição.

## Inventário
Execute `node scripts/auditar-multimoeda.cjs` na raiz do worktree. O script lista caminhos que precisam de revisão, sem acessar o banco ou segredos. O inventário é heurístico, não comprova cobertura total.

## Portões de ativação
1. Integrar criação/edição de cursos, polos, matrículas, contratos, parcelamento e rematrículas ao núcleo.
2. Integrar contas a pagar e receber, baixas, caixa, conciliação, relatórios e portal aluno; migrar precisão monetária onde necessário.
3. Testar BRL, USD, EUR, JPY e KWD, permissões, segregação entre instituições e conservação dos valores existentes.
4. Homologar provedor internacional separado e bloquear moedas não suportadas por canal. Sem sandbox Asaas na operação atual.

Não publicar como funcionalidade internacional completa. A migração deve ser revisada e aplicada antes do merge se o Prisma Client passar a selecionar as novas colunas.
