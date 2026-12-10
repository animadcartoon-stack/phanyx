-- Campos opcionais: sem reclassificar valores históricos nem converter moedas.
ALTER TABLE "ConfiguracaoInstituicao" ADD COLUMN "moedaPadrao" VARCHAR(3);
ALTER TABLE "Polo" ADD COLUMN "moedaPadrao" VARCHAR(3);
ALTER TABLE "Curso" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "Matricula" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "LancamentoFinanceiro" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "MovimentoCaixa" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "Pagamento" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "Caixa" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "CobrancaFinanceira" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "Cobranca" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "Contrato" ADD COLUMN "moeda" VARCHAR(3);
ALTER TABLE "MatriculaOnlineIbe" ADD COLUMN "moeda" VARCHAR(3);
