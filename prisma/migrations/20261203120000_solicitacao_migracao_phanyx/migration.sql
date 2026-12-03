-- PHANYX: apenas novas tabelas. NAO executar em producao nesta etapa.
CREATE TABLE "SolicitacaoMigracaoPhanyx" (
    "id" TEXT NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "nomeInstituicao" TEXT NOT NULL,
    "emailContato" TEXT NOT NULL,
    "sistemaAnterior" TEXT NOT NULL,
    "comprovanteChave" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "aprovadaPorId" INTEGER,
    "aprovadaEm" TIMESTAMP(3),
    "motivoDecisao" TEXT,
    "descontoPercentual" DECIMAL(5,2) NOT NULL DEFAULT 70.00,
    "quantidadeMensalidades" INTEGER NOT NULL DEFAULT 12,
    "itensElegiveis" JSONB,
    "primeiraCobrancaEm" TIMESTAMP(3),
    "conviteHash" TEXT,
    "conviteExpiraEm" TIMESTAMP(3),
    "conviteUsadoEm" TIMESTAMP(3),
    "adesaoInstituicaoId" TEXT,
    "assinaturaPhanyxId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SolicitacaoMigracaoPhanyx_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SolicitacaoMigracaoPhanyx_desconto_positivo" CHECK ("descontoPercentual" >= 0 AND "descontoPercentual" <= 100),
    CONSTRAINT "SolicitacaoMigracaoPhanyx_mensalidades_positivas" CHECK ("quantidadeMensalidades" > 0)
);
CREATE UNIQUE INDEX "SolicitacaoMigracaoPhanyx_conviteHash_key" ON "SolicitacaoMigracaoPhanyx"("conviteHash");
CREATE UNIQUE INDEX "SolicitacaoMigracaoPhanyx_adesaoInstituicaoId_key" ON "SolicitacaoMigracaoPhanyx"("adesaoInstituicaoId");
CREATE UNIQUE INDEX "SolicitacaoMigracaoPhanyx_assinaturaPhanyxId_key" ON "SolicitacaoMigracaoPhanyx"("assinaturaPhanyxId");
CREATE INDEX "SolicitacaoMigracaoPhanyx_cnpj_status_idx" ON "SolicitacaoMigracaoPhanyx"("cnpj", "status");
CREATE INDEX "SolicitacaoMigracaoPhanyx_status_createdAt_idx" ON "SolicitacaoMigracaoPhanyx"("status", "createdAt");
-- Impede segunda solicitacao aberta/aprovada para o mesmo CNPJ. Mantem historico das encerradas.
CREATE UNIQUE INDEX "SolicitacaoMigracaoPhanyx_cnpj_aberta_key" ON "SolicitacaoMigracaoPhanyx"("cnpj") WHERE "status" IN ('PENDENTE', 'APROVADA', 'ATIVA');
ALTER TABLE "SolicitacaoMigracaoPhanyx" ADD CONSTRAINT "SolicitacaoMigracaoPhanyx_adesaoInstituicaoId_fkey" FOREIGN KEY ("adesaoInstituicaoId") REFERENCES "AdesaoInstituicao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SolicitacaoMigracaoPhanyx" ADD CONSTRAINT "SolicitacaoMigracaoPhanyx_assinaturaPhanyxId_fkey" FOREIGN KEY ("assinaturaPhanyxId") REFERENCES "AssinaturaPhanyx"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CicloPromocaoMigracaoPhanyx" (
    "id" SERIAL NOT NULL,
    "solicitacaoId" TEXT NOT NULL,
    "numeroCiclo" INTEGER NOT NULL,
    "dataVencimento" DATE NOT NULL,
    "asaasPaymentId" TEXT,
    "valorRegular" DECIMAL(10,2) NOT NULL,
    "valorPromocional" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PREVISTO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CicloPromocaoMigracaoPhanyx_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CicloPromocaoMigracaoPhanyx_numero_1_a_12" CHECK ("numeroCiclo" >= 1 AND "numeroCiclo" <= 12),
    CONSTRAINT "CicloPromocaoMigracaoPhanyx_valores_nao_negativos" CHECK ("valorRegular" >= 0 AND "valorPromocional" >= 0)
);
CREATE UNIQUE INDEX "CicloPromocaoMigracaoPhanyx_asaasPaymentId_key" ON "CicloPromocaoMigracaoPhanyx"("asaasPaymentId");
CREATE UNIQUE INDEX "CicloPromocaoMigracaoPhanyx_solicitacaoId_numeroCiclo_key" ON "CicloPromocaoMigracaoPhanyx"("solicitacaoId", "numeroCiclo");
CREATE INDEX "CicloPromocaoMigracaoPhanyx_solicitacaoId_dataVencimento_idx" ON "CicloPromocaoMigracaoPhanyx"("solicitacaoId", "dataVencimento");
CREATE INDEX "CicloPromocaoMigracaoPhanyx_status_dataVencimento_idx" ON "CicloPromocaoMigracaoPhanyx"("status", "dataVencimento");
ALTER TABLE "CicloPromocaoMigracaoPhanyx" ADD CONSTRAINT "CicloPromocaoMigracaoPhanyx_solicitacaoId_fkey" FOREIGN KEY ("solicitacaoId") REFERENCES "SolicitacaoMigracaoPhanyx"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
