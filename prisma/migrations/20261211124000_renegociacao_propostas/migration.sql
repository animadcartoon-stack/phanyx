-- Estrutura aditiva: propostas somente; nenhuma dívida ou pagamento será alterado.
CREATE TABLE "AcordoRenegociacao" (
  "id" TEXT NOT NULL,
  "instituicaoId" INTEGER NOT NULL,
  "alunoId" INTEGER NOT NULL,
  "responsavelId" INTEGER NOT NULL,
  "responsavelNome" TEXT NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'PROPOSTA',
  "moeda" VARCHAR(3) NOT NULL,
  "total" DECIMAL(18,2) NOT NULL,
  "desconto" DECIMAL(18,2) NOT NULL,
  "entrada" DECIMAL(18,2) NOT NULL,
  "liquido" DECIMAL(18,2) NOT NULL,
  "restante" DECIMAL(18,2) NOT NULL,
  "origens" JSONB NOT NULL,
  "parcelas" JSONB NOT NULL,
  "justificativa" TEXT NOT NULL,
  "chave" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AcordoRenegociacao_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AcordoRenegociacao_proposta_check" CHECK ("estado" = 'PROPOSTA' AND "moeda" = 'BRL' AND "total" > 0 AND "desconto" >= 0 AND "entrada" >= 0 AND "restante" > 0 AND "liquido" = "total" - "desconto" AND "restante" = "liquido" - "entrada")
);
CREATE UNIQUE INDEX "AcordoRenegociacao_instituicaoId_chave_key" ON "AcordoRenegociacao"("instituicaoId", "chave");
CREATE INDEX "AcordoRenegociacao_instituicaoId_alunoId_createdAt_idx" ON "AcordoRenegociacao"("instituicaoId", "alunoId", "createdAt");
ALTER TABLE "AcordoRenegociacao" ADD CONSTRAINT "AcordoRenegociacao_instituicaoId_fkey" FOREIGN KEY ("instituicaoId") REFERENCES "Instituicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AcordoRenegociacao" ADD CONSTRAINT "AcordoRenegociacao_alunoId_instituicaoId_fkey" FOREIGN KEY ("alunoId", "instituicaoId") REFERENCES "Aluno"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AcordoRenegociacao" ADD CONSTRAINT "AcordoRenegociacao_responsavelId_instituicaoId_fkey" FOREIGN KEY ("responsavelId", "instituicaoId") REFERENCES "User"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;
