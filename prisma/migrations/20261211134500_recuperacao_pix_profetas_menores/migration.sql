CREATE TABLE "MatriculaOnlineIbePixReenvio" (
    "pagamentoId" TEXT NOT NULL,
    "solicitadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatriculaOnlineIbePixReenvio_pkey" PRIMARY KEY ("pagamentoId"),
    CONSTRAINT "MatriculaOnlineIbePixReenvio_pagamentoId_fkey"
      FOREIGN KEY ("pagamentoId") REFERENCES "MatriculaOnlineIbePagamento"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
