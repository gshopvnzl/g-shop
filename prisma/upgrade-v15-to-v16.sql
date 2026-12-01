-- Migración idempotente v15 -> v16:
-- Opciones de retiro / entrega en destino para paquetes (Retiro en almacén, Delivery en destino, Envío nacional).

ALTER TABLE "Package"
  ADD COLUMN IF NOT EXISTS "deliveryMethod" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryAgency" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryRequestedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Package_deliveryStatus_idx" ON "Package" ("deliveryStatus");
CREATE INDEX IF NOT EXISTS "Package_deliveryMethod_idx" ON "Package" ("deliveryMethod");
