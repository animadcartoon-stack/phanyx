# Etapa 4B2 — boletos e divergências
- A moeda da nova reserva de boleto segue a moeda da dívida (BRL explícito ou null legado); não converte valores e não classifica retroativamente.
- Emissão, baixa e redirecionamento recusam moedas estrangeiras e diferenças entre cobrança e dívida. A resolução de divergência filtra destinos pela mesma classificação. Histórico de pagamentos com moeda explícita divergente bloqueia a operação.
- Caixas explicitamente estrangeiros não podem receber baixa de boleto brasileiro; caixa legado continua no fluxo existente. A segregação completa dos caixas e a classificação dos pagamentos ainda são etapas futuras.
- Uma cobrança histórica sem classificação ligada a uma dívida BRL explícita exige revisão, não atualização automática.
- Não cria nova renegociação, não altera contratos, migrações, credenciais, webhooks nem cobrança externa. O parcelamento puro de dívidas homogêneas continua disponível no núcleo de encargos; interface de renegociação permanece pendente.
