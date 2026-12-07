CREATE TABLE "BancoCatalogoGlobal" ("id" TEXT NOT NULL PRIMARY KEY, "pais" TEXT NOT NULL, "nome" TEXT NOT NULL, "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "codigo" TEXT, "ativa" BOOLEAN NOT NULL DEFAULT true, "atualizadoEm" TIMESTAMP(3) NOT NULL);
CREATE INDEX "BancoCatalogoGlobal_pais_ativa_idx" ON "BancoCatalogoGlobal"("pais", "ativa");
