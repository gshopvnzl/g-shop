-- ─────────────────────────────────────────────────────────────────────────────
-- Actualización v7 → v8 (origen del paquete, vínculo paquete↔orden, limpieza de moneda de referencia).
-- Idempotente y SIN pérdida de datos: puedes ejecutarlo varias veces.
--
--   npm run db:upgrade8          (equivale a: prisma db execute --file prisma/upgrade-v7-to-v8.sql)
--   npm run db:push              (queda en "ya sincronizado")
--
-- En una instalación nueva no hace falta: `npm run db:setup` crea todo.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Enum de origen
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PackageOrigin') THEN
    CREATE TYPE "PackageOrigin" AS ENUM ('USA', 'CHINA', 'OTHER');
  END IF;
END $$;

-- 2) Origen de cada paquete. Valor por defecto SEGURO = CHINA: hasta ahora el estado 2 decía «En aduana / China»,
--    así que todos los paquetes existentes conservan exactamente el mismo texto.
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "origin" "PackageOrigin" NOT NULL DEFAULT 'CHINA';

-- 3) Origen preseleccionado en el formulario (configurable en Ajustes)
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "defaultPackageOrigin" "PackageOrigin" NOT NULL DEFAULT 'CHINA';

-- 4) Índice para «paquetes de una orden» (la columna "orderId" ya existía desde la v2)
CREATE INDEX IF NOT EXISTS "Package_orderId_idx" ON "Package"("orderId");

-- 5) Limpieza de la referencia de moneda inválida (causa de «Referencia en USD: $1,370,000.00»):
--    se anula si la moneda de referencia es igual a la base, o si falta la tasa, o si la tasa no es > 0.
UPDATE "Order"
SET "localCurrency" = NULL, "exchangeRate" = NULL
WHERE ("localCurrency" IS NOT NULL AND ("localCurrency"::text = "currency"::text OR "exchangeRate" IS NULL OR "exchangeRate" <= 0))
   OR ("localCurrency" IS NULL AND "exchangeRate" IS NOT NULL);
