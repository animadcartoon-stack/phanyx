-- Base do núcleo interno: não executa acordos nem altera registros financeiros existentes.
ALTER TABLE "AcordoRenegociacao" ADD COLUMN "efetivadoEm" TIMESTAMP(3), ADD COLUMN "efetivadoPorId" INTEGER, ADD COLUMN "efetivadoPorNome" TEXT;
CREATE UNIQUE INDEX "AcordoRenegociacao_id_instituicaoId_key" ON "AcordoRenegociacao"("id", "instituicaoId");
ALTER TABLE "AcordoRenegociacao" DROP CONSTRAINT "AcordoRenegociacao_proposta_check";
ALTER TABLE "AcordoRenegociacao" ADD CONSTRAINT "AcordoRenegociacao_estado_check" CHECK (
  (("estado" = 'PROPOSTA' AND "efetivadoEm" IS NULL AND "efetivadoPorId" IS NULL AND "efetivadoPorNome" IS NULL)
   OR ("estado" = 'EFETIVADO' AND "efetivadoEm" IS NOT NULL AND "efetivadoPorId" > 0 AND "efetivadoPorId" IS NOT NULL AND "efetivadoPorNome" IS NOT NULL AND length("efetivadoPorNome") > 0))
  AND "moeda" = 'BRL' AND "total" > 0 AND "desconto" >= 0 AND "entrada" >= 0 AND "restante" > 0
  AND "liquido" = "total" - "desconto" AND "restante" = "liquido" - "entrada"
);
CREATE TABLE "VinculoRenegociacao" (
  "id" SERIAL NOT NULL,
  "instituicaoId" INTEGER NOT NULL,
  "acordoId" TEXT NOT NULL,
  "lancamentoId" INTEGER NOT NULL,
  "papel" TEXT NOT NULL,
  "numero" INTEGER NOT NULL,
  CONSTRAINT "VinculoRenegociacao_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VinculoRenegociacao_papel_check" CHECK (("papel" IN ('ORIGEM','PARCELA') AND "numero" > 0) OR ("papel" = 'ENTRADA' AND "numero" = 0))
);
CREATE UNIQUE INDEX "VinculoRenegociacao_lancamentoId_instituicaoId_key" ON "VinculoRenegociacao"("lancamentoId", "instituicaoId");
CREATE UNIQUE INDEX "VinculoRenegociacao_acordoId_papel_numero_key" ON "VinculoRenegociacao"("acordoId", "papel", "numero");
CREATE INDEX "VinculoRenegociacao_instituicaoId_acordoId_idx" ON "VinculoRenegociacao"("instituicaoId", "acordoId");
ALTER TABLE "VinculoRenegociacao" ADD CONSTRAINT "VinculoRenegociacao_acordoId_instituicaoId_fkey" FOREIGN KEY ("acordoId", "instituicaoId") REFERENCES "AcordoRenegociacao"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VinculoRenegociacao" ADD CONSTRAINT "VinculoRenegociacao_lancamentoId_instituicaoId_fkey" FOREIGN KEY ("lancamentoId", "instituicaoId") REFERENCES "LancamentoFinanceiro"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;
