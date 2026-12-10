-- Somente campos novos; nenhum registro historico e modificado.
ALTER TABLE "MatriculaOnlineIbePagamento"
 ADD COLUMN "pixTipoSnapshot" TEXT,
 ADD COLUMN "pixChaveSnapshot" TEXT,
 ADD COLUMN "pixTitularSnapshot" TEXT,
 ADD COLUMN "pixBancoSnapshot" TEXT,
 ADD COLUMN "pixEndToEndId" TEXT,
 ADD COLUMN "pixConfirmadoPorId" INTEGER,
 ADD COLUMN "pixConfirmadoEm" TIMESTAMP(3);
CREATE UNIQUE INDEX "MatriculaOnlineIbePagamento_pixEndToEndId_key" ON "MatriculaOnlineIbePagamento"("pixEndToEndId");
