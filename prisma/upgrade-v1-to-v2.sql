-- ─────────────────────────────────────────────────────────────────────────────
-- Actualización v1 → v2 para bases de datos que YA tienen datos (órdenes, clientes).
-- Ejecútalo ANTES de `npm run db:push`:
--
--   npx prisma db execute --file prisma/upgrade-v1-to-v2.sql --schema prisma/schema.prisma
--   npm run db:push
--
-- En una instalación nueva NO hace falta: db:push crea todo y el seed asigna los códigos.
-- Es idempotente (se puede ejecutar más de una vez).
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Nuevo rol (no se puede usar dentro de la misma transacción donde se crea; por eso va solo)
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'WAREHOUSE';

-- 2) Nombre/apellido
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "firstName" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastName" TEXT;
UPDATE "User"
SET "firstName" = split_part("name", ' ', 1),
    "lastName"  = NULLIF(btrim(substr("name", length(split_part("name", ' ', 1)) + 1)), '')
WHERE "role" = 'CLIENT' AND "firstName" IS NULL;

-- 3) Código de cliente: SERIAL crea la secuencia "ClientProfile_clientNumber_seq" y numera las filas existentes
ALTER TABLE "ClientProfile" ADD COLUMN IF NOT EXISTS "clientNumber" SERIAL;
ALTER TABLE "ClientProfile" ADD COLUMN IF NOT EXISTS "clientCode" TEXT;
ALTER TABLE "ClientProfile" ADD COLUMN IF NOT EXISTS "nationalId" TEXT;
UPDATE "ClientProfile" SET "clientCode" = 'GS-' || "clientNumber" WHERE "clientCode" IS NULL;
ALTER TABLE "ClientProfile" ALTER COLUMN "clientCode" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "ClientProfile_clientNumber_key" ON "ClientProfile"("clientNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "ClientProfile_clientCode_key" ON "ClientProfile"("clientCode");
CREATE UNIQUE INDEX IF NOT EXISTS "ClientProfile_nationalId_key" ON "ClientProfile"("nationalId");

-- 4) Los códigos nuevos arrancan en 1001 (o por encima del mayor existente)
SELECT setval(
  pg_get_serial_sequence('"ClientProfile"', 'clientNumber'),
  GREATEST(1000, COALESCE((SELECT MAX("clientNumber") FROM "ClientProfile"), 0)),
  true
);
