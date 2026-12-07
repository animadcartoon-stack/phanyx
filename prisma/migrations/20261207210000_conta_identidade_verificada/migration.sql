ALTER TABLE "ContaFinanceiraInstituicao" ADD COLUMN "identidadeCarteiraVerificada" TEXT, ADD COLUMN "conexaoVerificadaEm" TIMESTAMP(3);
CREATE UNIQUE INDEX "ContaFinanceiraInstituicao_identidadeCarteiraVerificada_key" ON "ContaFinanceiraInstituicao"("identidadeCarteiraVerificada");
