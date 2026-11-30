-- Upgrade v11 -> v12: foto del paquete (Cloudinary) visible para admin, bodega y cliente
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "photoUrl" TEXT;
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "photoKey" TEXT;
