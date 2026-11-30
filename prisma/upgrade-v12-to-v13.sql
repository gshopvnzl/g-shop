-- Upgrade v12 -> v13:
-- 1) Prefijo de cliente independiente por país en ShippingOrigin (editable desde Ajustes)
-- 2) Sub-paquetes (PackagePiece + PackagePieceImage) para adjuntar múltiples paquetes con su propio tracking e imágenes

ALTER TABLE "ShippingOrigin" ADD COLUMN IF NOT EXISTS "clientPrefix" TEXT;

-- Asigna prefijos iniciales por país solo si aún están vacíos (no pisa los personalizados en Ajustes)
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-US' WHERE "code" = 'USA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CN' WHERE "code" = 'CHINA' AND "clientPrefix" IS NULL;
UPDATE "ShippingOrigin" SET "clientPrefix" = 'GS-CO' WHERE "code" = 'COLOMBIA' AND "clientPrefix" IS NULL;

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
