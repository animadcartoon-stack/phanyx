-- Optional identification fields; existing accounts remain unchanged.
ALTER TABLE "ContaFinanceiraInstituicao"
  ADD COLUMN "paisBanco" TEXT,
  ADD COLUMN "nomeBanco" TEXT,
  ADD COLUMN "swiftBic" TEXT,
  ADD COLUMN "iban" TEXT,
  ADD COLUMN "routingNumber" TEXT;
