-- Etapa 5: conciliação exclusivamente em sandbox / homologação.
-- Aditiva. Não migra dados nem ativa promoções existentes.
ALTER TABLE "SolicitacaoMigracaoPhanyx"
 ADD COLUMN "sincronizacaoToken" VARCHAR(80),
 ADD COLUMN "sincronizacaoBloqueadaAte" TIMESTAMP(3),
 ADD COLUMN "ultimaSincronizacaoEm" TIMESTAMP(3),
 ADD COLUMN "ultimoErroSincronizacao" TEXT;
CREATE INDEX "SolicitacaoMigracaoPhanyx_status_ultimaSincronizacaoEm_idx"
 ON "SolicitacaoMigracaoPhanyx"("status", "ultimaSincronizacaoEm");
