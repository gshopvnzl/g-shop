-- ─────────────────────────────────────────────────────────────────────────────
-- Actualización v8 → v9 (cantidad de paquetes por guía en pre-alerta y bodega).
-- Idempotente y SIN pérdida de datos: puedes ejecutarlo varias veces.
--
--   npm run db:upgrade9
--   npm run db:push
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "Package" ADD COLUMN IF NOT EXISTS "packageCount" INTEGER NOT NULL DEFAULT 1;
