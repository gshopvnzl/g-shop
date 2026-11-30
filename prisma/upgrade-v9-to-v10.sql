-- Upgrade v9 -> v10: logo personalizado desde Ajustes (fondos claros y oscuros)
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
ALTER TABLE "ShopSettings" ADD COLUMN IF NOT EXISTS "logoDarkUrl" TEXT;
