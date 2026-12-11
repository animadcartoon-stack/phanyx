CREATE TABLE "MatriculaOnlineIbePixOpenFinance" (
    "pagamentoId" TEXT NOT NULL,
    "solicitacaoId" TEXT NOT NULL,
    "recebedorId" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "consultadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatriculaOnlineIbePixOpenFinance_pkey" PRIMARY KEY ("pagamentoId"),
    CONSTRAINT "MatriculaOnlineIbePixOpenFinance_pagamentoId_fkey"
        FOREIGN KEY ("pagamentoId") REFERENCES "MatriculaOnlineIbePagamento"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MatriculaOnlineIbePixOpenFinance_solicitacaoId_key" ON "MatriculaOnlineIbePixOpenFinance"("solicitacaoId");
CREATE INDEX "MatriculaOnlineIbePixOpenFinance_consultadoEm_idx" ON "MatriculaOnlineIbePixOpenFinance"("consultadoEm");
