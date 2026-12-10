# Checkout PIX institucional — etapa 2

Escopo: Profetas Menores, IBE. O sistema seleciona a conta padrão da própria instituição e congela seus dados no pedido. Conta manual válida permite somente PIX direto. Novos pagamentos desse curso não podem usar a carteira comercial do PHANYX. Pagamentos antigos mantêm vínculos e conciliação Asaas. Outras rotas acadêmicas ainda precisam de auditoria separada.

O aluno copia a chave e paga no app bancário; não há QR Code dinâmico, consulta automática, cartão via Nubank ou upload de comprovante nesta etapa. O financeiro deve conferir o crédito real no extrato, o titular e o valor, e registrar o EndToEndId na página /admin/financeiro/pix-institucional. O identificador único no banco evita reutilização; a transação existente controla matrícula/disciplinas/contrato/caixa/e-mail. Crédito recebido sem vaga exige análise. Prazo de instrução PIX: até 24h ou fim da oferta, o que ocorrer primeiro. Recebimentos tardios devem ser tratados pelo financeiro; não pagar novamente.

Migração aditiva. Não alterar credenciais, webhooks comerciais, registros históricos ou executar cobrança. Validar compilação e testes em CI. Testes desta etapa incluem validação pura; confirmação integral exige teste controlado com recebimento real e autorização. Não marcar pagamentos automaticamente por comprovante.

A conta manual deve ter chave PIX e titular realmente registrados no banco. O cadastro não verifica a titularidade bancária. O PIX manual não é confirmação automática. Arquivamento de contas e videoaulas serão fases separadas.
