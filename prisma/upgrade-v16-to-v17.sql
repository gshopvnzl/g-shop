-- Migración idempotente v16 -> v17:
-- Tarifa preferencial permanente por cliente y por bodega (ClientProfile.preferentialRates).

ALTER TABLE "ClientProfile"
  ADD COLUMN IF NOT EXISTS "preferentialRates" JSONB;
