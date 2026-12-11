# Etapa 4B1 — cálculos de encargos e pagamentos parciais

- Núcleo puro: juros/multas percentuais, saldo parcial e divisão de dívidas na mesma moeda em unidades mínimas ISO, sem conversão.
- Recebimentos PATCH: aplica cálculos exatos a lançamentos explicitamente BRL, rejeita moedas não homologadas ou históricos com moeda explícita incompatível. Legado nulo conserva comportamento anterior. Não reclassifica históricos.
- A gravação de moeda no pagamento e movimento de caixa permanece fora deste patch, até homologar a segregação dos caixas e sua abertura. Não confundir ausência de classificação histórica com BRL verificado. O adaptador de cálculos BRL usa valores históricos da própria dívida sem alterar seus registros.
- A função pura de parcelamento de dívidas ainda não está ligada a uma tela ou API de renegociação. Baixa de boletos, demais caminhos de cobrança, contratos, relatórios e integrações internacionais ainda pendentes. Nenhuma migração, chamada ao Asaas ou mudança de credenciais.
