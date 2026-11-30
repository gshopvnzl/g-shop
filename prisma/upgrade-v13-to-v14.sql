-- Upgrade v13 -> v14:
-- Tarifas por kilo por país ($ USD y € EUR para Colombia con tasa a USD) + cotización automática guardada en Package.
-- Incluye también las sentencias idempotentes de v13 por si se ejecuta de una sola vez en producción.

ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "clientPrefix" TEXT;
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "rateCurrency" TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "ratePerKg" DECIMAL(10, 2);
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "usdExchangeRate" DECIMAL(12, 6) NOT NULL DEFAULT 1;

-- Prefijos iniciales por país (sin pisar los ya editados)
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-US' WHERE "code" = 'USA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CN' WHERE "code" = 'CHINA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CO' WHERE "code" = 'COLOMBIA' AND "clientPrefix" IS NULL;

-- Colombia usa Euros (€) por defecto; los demás usan Dólares ($)
UPDATE "ShippingOrigin"
SET "rateCurrency" = 'EUR',
    "usdExchangeRate" = CASE WHEN "usdExchangeRate" = 1 THEN 1.08 ELSE "usdExchangeRate" END
WHERE "code" = 'COLOMBIA' AND "rateCurrency" = 'USD' AND "ratePerKg" IS NULL;

-- Columnas de cotización en Package
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "rateCurrency" TEXT;
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "ratePerKg" DECIMAL(10, 2);
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "rateExchangeToUsd" DECIMAL(12, 6);
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "quotedUsd" DECIMAL(12, 2);

-- Tablas de sub-paquetes (idempotente)
CREATE TABLE IF NOT EXISTS "PackagePiece" (
  "id" TEXT NOT NULL,
  "packageId" TEXT NOT NULL,
  "trackingCode" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PackagePiece_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PackagePiece_packageId_fkey'
  ) THEN
    ALTER TABLE "PackagePiece"
      ADD CONSTRAINT "PackagePiece_packageId_fkey"
      FOREIGN KEY ("packageId") REFERENCES "Package"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "PackagePiece_packageId_createdAt_idx" ON "PackagePiece"("packageId", "createdAt");
CREATE INDEX IF NOT EXISTS "PackagePiece_trackingCode_idx" ON "PackagePiece"("trackingCode");

CREATE TABLE IF NOT EXISTS "PackagePieceImage" (
  "id" TEXT NOT NULL,
  "pieceId" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "url" TEXT NOT NULL,
  "fileKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PackagePieceImage_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PackagePieceImage_pieceId_fkey'
  ) THEN
    ALTER TABLE "PackagePieceImage"
      ADD CONSTRAINT "PackagePieceImage_pieceId_fkey"
      FOREIGN KEY ("pieceId") REFERENCES "PackagePiece"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "PackagePieceImage_pieceId_position_idx" ON "PackagePieceImage"("pieceId", "position");
