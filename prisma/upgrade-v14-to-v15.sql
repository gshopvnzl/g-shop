-- Upgrade v14 -> v15:
-- Control de pago y comprobante en paquetes logísticos (UNPAID / PROOF_SENT / PAID)
-- 100% aditivo e idempotente para producción.

ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID';
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paymentProofUrl" TEXT;
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paymentProofKey" TEXT;
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paymentProofNote" TEXT;
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paymentSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Package_paymentStatus_idx" ON "Package"("paymentStatus");
