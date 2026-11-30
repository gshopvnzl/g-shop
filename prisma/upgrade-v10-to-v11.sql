-- Upgrade v10 -> v11: orígenes de paquetes dinámicos (incluyendo Colombia + escalable desde Ajustes)
-- 1) Convierte las columnas origin y defaultPackageOrigin de enum fijo a TEXT (conservando todos los datos actuales)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Package' AND column_name = 'origin' AND data_type = 'USER-DEFINED'
  ) THEN
    ALTER TABLE "Package" ALTER COLUMN "origin" DROP DEFAULT;
    ALTER TABLE "Package" ALTER COLUMN "origin" TYPE TEXT USING "origin"::TEXT;
    ALTER TABLE "Package" ALTER COLUMN "origin" SET DEFAULT 'CHINA';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ShopSettings' AND column_name = 'defaultPackageOrigin' AND data_type = 'USER-DEFINED'
  ) THEN
    ALTER TABLE "ShopSettings" ALTER COLUMN "defaultPackageOrigin" DROP DEFAULT;
    ALTER TABLE "ShopSettings" ALTER COLUMN "defaultPackageOrigin" TYPE TEXT USING "defaultPackageOrigin"::TEXT;
    ALTER TABLE "ShopSettings" ALTER COLUMN "defaultPackageOrigin" SET DEFAULT 'CHINA';
  END IF;
END $$;

-- 2) Crea la tabla ShippingOrigin para administrar países/orígenes desde Ajustes
CREATE TABLE IF NOT EXISTS "ShippingOrigin" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "shortLabel" TEXT NOT NULL,
  "receivedText" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT 'slate',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShippingOrigin_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ShippingOrigin_code_key" ON "ShippingOrigin"("code");
CREATE INDEX IF NOT EXISTS "ShippingOrigin_isActive_sortOrder_idx" ON "ShippingOrigin"("isActive", "sortOrder");

-- 3) Inserta los 4 orígenes base (USA, China, Colombia, Otro) si no existen
INSERT INTO "ShippingOrigin" ("id", "code", "label", "shortLabel", "receivedText", "color", "isActive", "sortOrder")
VALUES
  ('orig_usa', 'USA', 'Estados Unidos', 'USA', 'En bodega / Aduana USA', 'sky', true, 0),
  ('orig_china', 'CHINA', 'China', 'China', 'En aduana / China', 'rose', true, 1),
  ('orig_colombia', 'COLOMBIA', 'Colombia', 'Colombia', 'En bodega / Colombia', 'amber', true, 2),
  ('orig_other', 'OTHER', 'Otro', 'Otro', 'En bodega / Aduana origen', 'slate', true, 3)
ON CONFLICT ("code") DO NOTHING;
