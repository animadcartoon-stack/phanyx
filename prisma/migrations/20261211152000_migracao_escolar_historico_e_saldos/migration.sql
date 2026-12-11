BEGIN;
CREATE UNIQUE INDEX "ItemMatricula_id_instituicaoId_key" ON "ItemMatricula"("id","instituicaoId");

CREATE TABLE "NotaHistoricaImportada" (
  "id" SERIAL PRIMARY KEY,
  "instituicaoId" INTEGER NOT NULL,
  "itemMatriculaId" INTEGER NOT NULL,
  "sistemaOrigem" VARCHAR(100) NOT NULL,
  "instituicaoOrigem" VARCHAR(100) NOT NULL,
  "idOrigem" VARCHAR(100) NOT NULL,
  "valor" DECIMAL(18,6) NOT NULL,
  "escalaMaxima" DECIMAL(18,6) NOT NULL,
  "dataCorte" DATE NOT NULL,
  "visivelAlunoEm" TIMESTAMP(3),
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "nota_historica_escala_check" CHECK ("escalaMaxima" > 0 AND "valor" >= 0 AND "valor" <= "escalaMaxima"),
  CONSTRAINT "NotaHistoricaImportada_itemMatriculaId_instituicaoId_fkey"
    FOREIGN KEY ("itemMatriculaId","instituicaoId") REFERENCES "ItemMatricula"("id","instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "nota_historica_origem_key" ON "NotaHistoricaImportada"("instituicaoId","sistemaOrigem","instituicaoOrigem","idOrigem");
CREATE INDEX "nota_historica_item_visibilidade_idx" ON "NotaHistoricaImportada"("instituicaoId","itemMatriculaId","visivelAlunoEm");

CREATE TABLE "SaldoAberturaImportado" (
  "id" SERIAL PRIMARY KEY,
  "instituicaoId" INTEGER NOT NULL,
  "lancamentoId" INTEGER NOT NULL,
  "sistemaOrigem" VARCHAR(100) NOT NULL,
  "instituicaoOrigem" VARCHAR(100) NOT NULL,
  "idOrigem" VARCHAR(100) NOT NULL,
  "moeda" VARCHAR(3) NOT NULL,
  "valorAberto" DECIMAL(19,3) NOT NULL,
  "vencimentoOriginal" DATE NOT NULL,
  "dataCorte" DATE NOT NULL,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "saldo_abertura_valor_check" CHECK ("valorAberto" > 0 AND "moeda" ~ '^[A-Z]{3}$'),
  CONSTRAINT "SaldoAberturaImportado_lancamentoId_instituicaoId_fkey"
    FOREIGN KEY ("lancamentoId","instituicaoId") REFERENCES "LancamentoFinanceiro"("id","instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "saldo_abertura_lancamento_key" ON "SaldoAberturaImportado"("lancamentoId","instituicaoId");
CREATE UNIQUE INDEX "saldo_abertura_origem_key" ON "SaldoAberturaImportado"("instituicaoId","sistemaOrigem","instituicaoOrigem","idOrigem");
COMMIT;
