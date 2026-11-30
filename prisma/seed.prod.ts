/**
 * Seed limpio de PRODUCCIÓN (Neon / Vercel):
 * - NO crea clientes de prueba, NO crea usuario de bodega demo, NO crea órdenes ni paquetes ficticios.
 * - Crea únicamente: restricciones de BD, secuencia de códigos de cliente (GS-1001+),
 *   tu usuario ADMIN real (desde ADMIN_EMAIL / ADMIN_PASSWORD), configuración base,
 *   los 4 orígenes base (USA, China, Colombia, Otro) y plantillas de WhatsApp.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_ORIGINS, DEFAULT_TEMPLATES, STATUS_ORDER } from "../src/lib/constants";

// Carga .env si existe (tsx no lo carga automáticamente como Prisma CLI)
const envPath = path.resolve(process.cwd(), ".env");
if (existsSync(envPath)) {
  for (const raw of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

const prisma = new PrismaClient();

const CONSTRAINTS: [string, string, string][] = [
  ["ItemImage", "item_image_position_chk", `"position" BETWEEN 0 AND 2`],
  ["OrderItem", "item_qty_chk", `"quantity" > 0`],
  ["OrderItem", "item_price_chk", `"unitPrice" >= 0`],
  ["Payment", "payment_amount_chk", `"amount" > 0`],
];

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? process.env.SEED_ADMIN_EMAIL)?.trim().toLowerCase();
  const password = (process.env.ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD)?.trim();
  const name = (process.env.ADMIN_NAME ?? process.env.SEED_ADMIN_NAME ?? "Administrador").trim();

  if (!email || !email.includes("@")) {
    throw new Error("Define ADMIN_EMAIL (o SEED_ADMIN_EMAIL) con el correo real del administrador en .env.");
  }
  if (!password || password.length < 10) {
    throw new Error("Define ADMIN_PASSWORD (o SEED_ADMIN_PASSWORD) con una contraseña segura de al menos 10 caracteres.");
  }

  for (const [table, cname, check] of CONSTRAINTS) {
    await prisma.$executeRawUnsafe(
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${cname}') THEN ALTER TABLE "${table}" ADD CONSTRAINT ${cname} CHECK (${check}); END IF; END $$;`,
    );
  }

  // Secuencia de códigos de cliente (GS-1001…)
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"ClientProfile"', 'clientNumber'), GREATEST(1000, COALESCE((SELECT MAX("clientNumber") FROM "ClientProfile"), 0)), true)`,
  );

  // Único usuario inicial: el administrador real
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      role: "ADMIN",
      passwordHash: await bcrypt.hash(password, 12),
    },
  });

  // Configuración inicial del negocio (editable luego en /admin/settings)
  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      businessName: process.env.BUSINESS_NAME?.trim() || "Go Shop",
      tagline: "Agente de Compras",
      clientCodePrefix: "GS",
      defaultPackageOrigin: "CHINA",
      defaultCurrency: "USD",
      defaultFeeType: "PERCENT",
      defaultFeeValue: "10.00",
      depositPercent: "50.00",
      quoteValidDays: 7,
    },
  });

  // 4 orígenes base (USA, China, Colombia, Otro — escalables desde Ajustes)
  for (let i = 0; i < DEFAULT_ORIGINS.length; i++) {
    const o = DEFAULT_ORIGINS[i];
    await prisma.shippingOrigin.upsert({
      where: { code: o.code },
      update: {},
      create: { ...o, isActive: true, sortOrder: i },
    });
  }

  // Plantillas de mensajes de WhatsApp por estado
  for (const status of STATUS_ORDER) {
    await prisma.messageTemplate.upsert({
      where: { status },
      update: {},
      create: { status, body: DEFAULT_TEMPLATES[status] },
    });
  }

  console.log(`✅ Producción inicializada sin usuarios de prueba. Admin listo: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
