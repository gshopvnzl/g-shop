-- Upgrade v13 -> v14 (unificado e idempotente):
-- 1) Prefijos por país + Tarifas generales por bodega:
--    - Colombia: por Kilo (KG) en Euros (€) con tasa a USD ($)
--    - China: por Metro Cúbico (CBM) en Dólares ($)
--    - Estados Unidos: por Pie Cúbico (CUFT / ft³) en Dólares ($)
-- 2) Bodega asignada por empleado (User.warehouseOrigin) para que al entrar le salga su bodega y tarifa de inmediato
-- 3) Sub-paquetes (PackagePiece + PackagePieceImage) y campos de cotización en Package

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "warehouseOrigin" TEXT;

ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "clientPrefix" TEXT;
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "rateUnit" TEXT NOT NULL DEFAULT 'KG';
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "rateCurrency" TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "ratePerKg" DECIMAL(10, 2);
ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "usdExchangeRate" DECIMAL(12, 6) NOT NULL DEFAULT 1;

-- Prefijos iniciales por país (sin pisar los ya personalizados)
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-US' WHERE "code" = 'USA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CN' WHERE "code" = 'CHINA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CO' WHERE "code" = 'COLOMBIA' AND "clientPrefix" IS NULL;

-- Unidades y monedas por defecto según bodega:
-- Estados Unidos -> Pie cúbico (CUFT) en $
UPDATE "ShippingOrigin" SET "rateUnit" = 'CUFT', "rateCurrency" = 'USD' WHERE "code" = 'USA' AND "ratePerKg" IS NULL;
-- China -> Metro cúbico (CBM) en $
UPDATE "ShippingOrigin" SET "rateUnit" = 'CBM', "rateCurrency" = 'USD' WHERE "code" = 'CHINA' AND "ratePerKg" IS NULL;
-- Colombia -> Kilo (KG) en €
UPDATE "ShippingOrigin"
SET "rateUnit" = 'KG',
    "rateCurrency" = 'EUR',
    "usdExchangeRate" = CASE WHEN "usdExchangeRate" = 1 THEN 1.08 ELSE "usdExchangeRate" END
WHERE "code" = 'COLOMBIA' AND "ratePerKg" IS NULL;

-- Columnas de cotización y volumen en Package
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "volumeAmount" DECIMAL(10, 4);
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "rateUnit" TEXT;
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
