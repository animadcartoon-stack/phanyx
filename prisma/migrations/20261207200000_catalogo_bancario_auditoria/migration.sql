CREATE TABLE "BancoCatalogoAuditoria" ("id" SERIAL NOT NULL PRIMARY KEY, "administradorId" TEXT NOT NULL, "acao" TEXT NOT NULL, "detalhes" JSONB NOT NULL, "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "BancoCatalogoAuditoria_criadoEm_idx" ON "BancoCatalogoAuditoria"("criadoEm");
