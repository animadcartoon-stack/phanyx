-- CreateTable
CREATE TABLE "TermoMatriculaConfiguracao" (
    "instituicaoId" INTEGER NOT NULL,
    "habilitado" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TermoMatriculaConfiguracao_pkey" PRIMARY KEY ("instituicaoId")
);

-- CreateTable
CREATE TABLE "TermoMatricula" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "nome" VARCHAR(200) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TermoMatricula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaVersao" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "termoId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "conteudo" TEXT NOT NULL,
    "publicadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TermoMatriculaVersao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaCampo" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "versaoId" INTEGER NOT NULL,
    "chave" VARCHAR(80) NOT NULL,
    "tipo" VARCHAR(40) NOT NULL,
    "pergunta" TEXT NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT false,
    "opcoes" JSONB,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TermoMatriculaCampo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaAplicabilidade" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "versaoId" INTEGER NOT NULL,
    "publico" TEXT NOT NULL DEFAULT 'TODOS',
    "matricula" BOOLEAN NOT NULL DEFAULT true,
    "rematricula" BOOLEAN NOT NULL DEFAULT true,
    "cursoIds" JSONB,
    "poloIds" JSONB,
    "periodoLetivo" TEXT,
    "vigenciaInicio" DATE,
    "vigenciaFim" DATE,

    CONSTRAINT "TermoMatriculaAplicabilidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaAceite" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "versaoId" INTEGER NOT NULL,
    "matriculaId" INTEGER NOT NULL,
    "registradoPorId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "nomeDeclarante" TEXT,
    "qualidadeDeclarante" TEXT,
    "metodoFormalizacao" TEXT,
    "referenciaFormalizacao" TEXT,
    "hashDocumento" TEXT,
    "registradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "formalizadoEm" TIMESTAMP(3),

    CONSTRAINT "TermoMatriculaAceite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaResposta" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "versaoId" INTEGER NOT NULL,
    "aceiteId" INTEGER NOT NULL,
    "campoId" INTEGER NOT NULL,
    "valor" JSONB NOT NULL,
    "registradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TermoMatriculaResposta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TermoMatriculaEvento" (
    "id" SERIAL NOT NULL,
    "instituicaoId" INTEGER NOT NULL,
    "aceiteId" INTEGER NOT NULL,
    "usuarioId" INTEGER,
    "tipo" VARCHAR(40) NOT NULL,
    "motivo" TEXT,
    "detalhes" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TermoMatriculaEvento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TermoMatricula_instituicaoId_ativo_idx" ON "TermoMatricula"("instituicaoId", "ativo");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatricula_id_instituicaoId_key" ON "TermoMatricula"("id", "instituicaoId");

-- CreateIndex
CREATE INDEX "TermoMatriculaVersao_instituicaoId_publicadoEm_idx" ON "TermoMatriculaVersao"("instituicaoId", "publicadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaVersao_id_instituicaoId_key" ON "TermoMatriculaVersao"("id", "instituicaoId");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaVersao_termoId_numero_key" ON "TermoMatriculaVersao"("termoId", "numero");

-- CreateIndex
CREATE INDEX "TermoMatriculaCampo_instituicaoId_versaoId_ordem_idx" ON "TermoMatriculaCampo"("instituicaoId", "versaoId", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaCampo_id_instituicaoId_versaoId_key" ON "TermoMatriculaCampo"("id", "instituicaoId", "versaoId");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaCampo_versaoId_chave_key" ON "TermoMatriculaCampo"("versaoId", "chave");

-- CreateIndex
CREATE INDEX "TermoMatriculaAplicabilidade_instituicaoId_versaoId_idx" ON "TermoMatriculaAplicabilidade"("instituicaoId", "versaoId");

-- CreateIndex
CREATE INDEX "TermoMatriculaAceite_instituicaoId_matriculaId_status_idx" ON "TermoMatriculaAceite"("instituicaoId", "matriculaId", "status");

-- CreateIndex
CREATE INDEX "TermoMatriculaAceite_instituicaoId_versaoId_idx" ON "TermoMatriculaAceite"("instituicaoId", "versaoId");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaAceite_id_instituicaoId_key" ON "TermoMatriculaAceite"("id", "instituicaoId");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaAceite_id_instituicaoId_versaoId_key" ON "TermoMatriculaAceite"("id", "instituicaoId", "versaoId");

-- CreateIndex
CREATE INDEX "TermoMatriculaResposta_instituicaoId_campoId_idx" ON "TermoMatriculaResposta"("instituicaoId", "campoId");

-- CreateIndex
CREATE UNIQUE INDEX "TermoMatriculaResposta_aceiteId_campoId_key" ON "TermoMatriculaResposta"("aceiteId", "campoId");

-- CreateIndex
CREATE INDEX "TermoMatriculaEvento_instituicaoId_aceiteId_criadoEm_idx" ON "TermoMatriculaEvento"("instituicaoId", "aceiteId", "criadoEm");

-- AddForeignKey
ALTER TABLE "TermoMatriculaConfiguracao" ADD CONSTRAINT "TermoMatriculaConfiguracao_instituicaoId_fkey" FOREIGN KEY ("instituicaoId") REFERENCES "Instituicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatricula" ADD CONSTRAINT "TermoMatricula_instituicaoId_fkey" FOREIGN KEY ("instituicaoId") REFERENCES "Instituicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaVersao" ADD CONSTRAINT "TermoMatriculaVersao_termoId_instituicaoId_fkey" FOREIGN KEY ("termoId", "instituicaoId") REFERENCES "TermoMatricula"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaCampo" ADD CONSTRAINT "TermoMatriculaCampo_versaoId_instituicaoId_fkey" FOREIGN KEY ("versaoId", "instituicaoId") REFERENCES "TermoMatriculaVersao"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaAplicabilidade" ADD CONSTRAINT "TermoMatriculaAplicabilidade_versaoId_instituicaoId_fkey" FOREIGN KEY ("versaoId", "instituicaoId") REFERENCES "TermoMatriculaVersao"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaAceite" ADD CONSTRAINT "TermoMatriculaAceite_versaoId_instituicaoId_fkey" FOREIGN KEY ("versaoId", "instituicaoId") REFERENCES "TermoMatriculaVersao"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaAceite" ADD CONSTRAINT "TermoMatriculaAceite_matriculaId_instituicaoId_fkey" FOREIGN KEY ("matriculaId", "instituicaoId") REFERENCES "Matricula"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaAceite" ADD CONSTRAINT "TermoMatriculaAceite_registradoPorId_instituicaoId_fkey" FOREIGN KEY ("registradoPorId", "instituicaoId") REFERENCES "User"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaResposta" ADD CONSTRAINT "TermoMatriculaResposta_aceiteId_instituicaoId_versaoId_fkey" FOREIGN KEY ("aceiteId", "instituicaoId", "versaoId") REFERENCES "TermoMatriculaAceite"("id", "instituicaoId", "versaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaResposta" ADD CONSTRAINT "TermoMatriculaResposta_campoId_instituicaoId_versaoId_fkey" FOREIGN KEY ("campoId", "instituicaoId", "versaoId") REFERENCES "TermoMatriculaCampo"("id", "instituicaoId", "versaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaEvento" ADD CONSTRAINT "TermoMatriculaEvento_aceiteId_instituicaoId_fkey" FOREIGN KEY ("aceiteId", "instituicaoId") REFERENCES "TermoMatriculaAceite"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TermoMatriculaEvento" ADD CONSTRAINT "TermoMatriculaEvento_usuarioId_instituicaoId_fkey" FOREIGN KEY ("usuarioId", "instituicaoId") REFERENCES "User"("id", "instituicaoId") ON DELETE RESTRICT ON UPDATE CASCADE;
