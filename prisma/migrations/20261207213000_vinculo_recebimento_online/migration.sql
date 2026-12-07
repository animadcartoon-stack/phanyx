-- Vinculo opcional: nao atribuir automaticamente contas aos registros anteriores.
ALTER TABLE "MatriculaOnlineIbePagamento"
 ADD COLUMN "instituicaoRecebimentoId" INTEGER,
 ADD COLUMN "contaRecebimentoId" INTEGER,
 ADD COLUMN "moedaRecebimento" TEXT;
CREATE UNIQUE INDEX "MatriculaOnlineIbe_id_instituicaoId_key" ON "MatriculaOnlineIbe"("id", "instituicaoId");
CREATE INDEX "OnlinePagamento_conta_instituicao_idx" ON "MatriculaOnlineIbePagamento"("contaRecebimentoId", "instituicaoRecebimentoId");
ALTER TABLE "MatriculaOnlineIbePagamento" ADD CONSTRAINT "OnlinePagamento_vinculo_completo_check" CHECK (
 ("instituicaoRecebimentoId" IS NULL AND "contaRecebimentoId" IS NULL AND "moedaRecebimento" IS NULL)
 OR ("instituicaoRecebimentoId" IS NOT NULL AND "contaRecebimentoId" IS NOT NULL AND "moedaRecebimento" IS NOT NULL AND "moedaRecebimento" ~ '^[A-Z]{3}$')
);
ALTER TABLE "MatriculaOnlineIbePagamento" ADD CONSTRAINT "OnlinePagamento_conta_instituicao_fkey" FOREIGN KEY ("contaRecebimentoId", "instituicaoRecebimentoId") REFERENCES "ContaFinanceiraInstituicao"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "MatriculaOnlineIbePagamento" ADD CONSTRAINT "OnlinePagamento_origem_instituicao_fkey" FOREIGN KEY ("matriculaOnlineIbeId", "instituicaoRecebimentoId") REFERENCES "MatriculaOnlineIbe"("id", "instituicaoId") ON DELETE CASCADE ON UPDATE RESTRICT;
