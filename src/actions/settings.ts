"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { z } from "zod";
import { AppError, safe } from "@/lib/errors";
import { IMAGE_STORAGE_URL_RE, removeFile } from "@/lib/storage";
import { settingsSchema, paymentAccountSchema, templateSchema, formToObject } from "@/lib/validators";

function revalidateBrand() {
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/settings");
  revalidatePath("/portal", "layout");
  revalidatePath("/bodega", "layout");
  revalidatePath("/login");
  revalidatePath("/registro");
  revalidatePath("/cotizar");
  revalidatePath("/o/[token]", "page");
}

function extractKey(url?: string | null) {
  if (!url) return null;
  const local = url.match(/^\/api\/files\/([a-f0-9-]{36}\.(?:jpg|png|webp|gif))$/);
  if (local) return local[1];
  const cloud = url.match(/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?([a-zA-Z0-9/_-]+)\.(?:jpg|jpeg|png|webp|gif)$/);
  return cloud ? `image:${cloud[1]}` : null;
}

export async function saveBrandLogo(input: { variant: "light" | "dark"; url: string }) {
  return safe(async () => {
    await requireAdmin();
    const parsed = z
      .object({
        variant: z.enum(["light", "dark"]),
        url: z.string().regex(IMAGE_STORAGE_URL_RE, "El logo debe ser una imagen válida (PNG, JPG, WEBP o GIF)."),
      })
      .parse(input);

    const current = await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { logoUrl: true, logoDarkUrl: true } });
    const prevUrl = parsed.variant === "light" ? current?.logoUrl : current?.logoDarkUrl;
    const data = parsed.variant === "light" ? { logoUrl: parsed.url } : { logoDarkUrl: parsed.url };

    await prisma.shopSettings.upsert({
      where: { id: 1 },
      create: { id: 1, businessName: "Go Shop", ...data },
      update: data,
    });

    const prevKey = extractKey(prevUrl);
    if (prevKey && prevUrl !== parsed.url) await removeFile(prevKey);
    revalidateBrand();
  });
}

export async function resetBrandLogo(variant: "light" | "dark") {
  return safe(async () => {
    await requireAdmin();
    const v = z.enum(["light", "dark"]).parse(variant);
    const current = await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { logoUrl: true, logoDarkUrl: true } });
    const prevUrl = v === "light" ? current?.logoUrl : current?.logoDarkUrl;
    const data = v === "light" ? { logoUrl: null } : { logoDarkUrl: null };

    await prisma.shopSettings.update({ where: { id: 1 }, data });
    const prevKey = extractKey(prevUrl);
    if (prevKey) await removeFile(prevKey);
    revalidateBrand();
  });
}

export async function updateSettings(formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const s = settingsSchema.parse(formToObject(formData));
    const data = { ...s, whatsappNumber: s.whatsappNumber ?? null, tagline: s.tagline ?? null, supportPhone: s.supportPhone ?? null };
    await prisma.shopSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
    revalidatePath("/admin/settings");
  });
}

export async function createPaymentAccount(formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const a = paymentAccountSchema.parse(formToObject(formData));
    // Los datos se escriben como líneas "Clave: valor" → objeto JSON
    const details: Record<string, string> = {};
    for (const line of a.details.split("\n")) {
      const idx = line.indexOf(":");
      if (idx > 0) details[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
    if (Object.keys(details).length === 0) details["Datos"] = a.details;
    const last = await prisma.paymentAccount.aggregate({ _max: { sortOrder: true } });
    await prisma.paymentAccount.create({
      data: {
        method: a.method,
        currency: a.currency,
        label: a.label,
        details,
        instructions: a.instructions ?? null,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    revalidatePath("/admin/settings");
  });
}

export async function togglePaymentAccount(id: string) {
  return safe(async () => {
    await requireAdmin();
    const acc = await prisma.paymentAccount.findUniqueOrThrow({ where: { id } });
    await prisma.paymentAccount.update({ where: { id }, data: { isActive: !acc.isActive } });
    revalidatePath("/admin/settings");
  });
}

export async function deletePaymentAccount(id: string) {
  return safe(async () => {
    await requireAdmin();
    await prisma.paymentAccount.delete({ where: { id } });
    revalidatePath("/admin/settings");
  });
}

export async function saveTemplate(formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const t = templateSchema.parse(formToObject(formData));
    if (!t.body.includes("{link}")) throw new AppError("VALIDATION", "El mensaje debe incluir {link} para que el cliente vea su orden.");
    await prisma.messageTemplate.upsert({
      where: { status: t.status },
      create: { status: t.status, body: t.body },
      update: { body: t.body },
    });
    revalidatePath("/admin/settings");
  });
}

const warehouseSchema = z.object({
  label: z.string().trim().min(2, "Pon un nombre (ej. China – Guangzhou)").max(60),
  country: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(60).optional()),
  addressTemplate: z.string().trim().min(10, "Escribe la dirección completa").max(1500),
});

function parseWarehouse(formData: FormData) {
  const w = warehouseSchema.parse(formToObject(formData));
  if (!w.addressTemplate.includes("{code}")) {
    throw new AppError("VALIDATION", "Incluye {code} en la dirección (ej. «Suite {code}» o «{name} {code}») para que el almacén identifique al cliente.");
  }
  return { label: w.label, country: w.country ?? null, addressTemplate: w.addressTemplate };
}

const revalidateWarehouses = () => {
  revalidatePath("/admin/settings");
  revalidatePath("/portal");
};

export async function createWarehouseAddress(formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const data = parseWarehouse(formData);
    const last = await prisma.warehouseAddress.aggregate({ _max: { sortOrder: true } });
    await prisma.warehouseAddress.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
    revalidateWarehouses();
  });
}

export async function updateWarehouseAddress(id: string, formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    await prisma.warehouseAddress.update({ where: { id }, data: parseWarehouse(formData) });
    revalidateWarehouses();
  });
}

export async function toggleWarehouseAddress(id: string) {
  return safe(async () => {
    await requireAdmin();
    const a = await prisma.warehouseAddress.findUniqueOrThrow({ where: { id } });
    await prisma.warehouseAddress.update({ where: { id }, data: { isActive: !a.isActive } });
    revalidateWarehouses();
  });
}

export async function deleteWarehouseAddress(id: string) {
  return safe(async () => {
    await requireAdmin();
    await prisma.warehouseAddress.delete({ where: { id } });
    revalidateWarehouses();
  });
}

// ───────────── Países / Orígenes de paquetes (escalables desde Ajustes) ─────────────

const originColorEnum = z.enum(["sky", "rose", "amber", "emerald", "violet", "indigo", "slate"]);
const originRateCurrencyEnum = z.enum(["USD", "EUR"]);
const originRateUnitEnum = z.enum(["KG", "CBM", "CUFT"]);

function parseOptionalRate(val: unknown, max: number, label: string): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d+)?$/.test(s)) throw new AppError("VALIDATION", `${label} debe ser un número válido (ej. 12.50).`);
  const n = Number(s);
  if (!(n > 0) || n > max) throw new AppError("VALIDATION", `${label} debe ser mayor que 0 y menor o igual a ${max}.`);
  return s;
}

function slugToOriginCode(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
}

function cleanOriginPrefix(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const clean = val
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 12);
  return clean.length >= 1 ? clean : null;
}

const revalidateOrigins = () => {
  revalidatePath("/admin/settings");
  revalidatePath("/admin/packages");
  revalidatePath("/admin/clients");
  revalidatePath("/admin");
  revalidatePath("/bodega");
  revalidatePath("/bodega/paquetes");
  revalidatePath("/portal");
  revalidatePath("/registro");
};

export async function createShippingOrigin(formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const raw = formToObject(formData);
    const parsed = z
      .object({
        label: z.string().trim().min(2, "Escribe el nombre del país (ej. Panamá)").max(50),
        shortLabel: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(30).optional()),
        receivedText: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(80).optional()),
        clientPrefix: z.any().optional(),
        rateUnit: originRateUnitEnum.default("KG"),
        rateCurrency: originRateCurrencyEnum.default("USD"),
        ratePerKg: z.any().optional(),
        usdExchangeRate: z.any().optional(),
        color: originColorEnum.default("emerald"),
      })
      .parse(raw);

    const code = slugToOriginCode(parsed.label);
    if (code.length < 2) throw new AppError("VALIDATION", "El nombre del país debe contener al menos 2 letras.");

    const existing = await prisma.shippingOrigin.findUnique({ where: { code } });
    if (existing) throw new AppError("DUPLICATE", `Ya existe un origen con el código ${code}.`);

    const shortLabel = parsed.shortLabel ?? parsed.label;
    const receivedText = parsed.receivedText ?? `En bodega / ${shortLabel}`;
    const clientPrefix = cleanOriginPrefix(parsed.clientPrefix);
    const ratePerKg = parseOptionalRate(parsed.ratePerKg, 100000, "La tarifa general");
    const usdExchangeRate =
      parsed.rateCurrency === "USD" ? "1" : (parseOptionalRate(parsed.usdExchangeRate, 1000, "La tasa € → $") ?? "1.08");
    const last = await prisma.shippingOrigin.aggregate({ _max: { sortOrder: true } });

    await prisma.shippingOrigin.create({
      data: {
        code,
        label: parsed.label,
        shortLabel,
        receivedText,
        clientPrefix,
        rateUnit: parsed.rateUnit,
        rateCurrency: parsed.rateCurrency,
        ratePerKg,
        usdExchangeRate,
        color: parsed.color,
        isActive: true,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    revalidateOrigins();
  });
}

export async function updateShippingOrigin(id: string, formData: FormData) {
  return safe(async () => {
    await requireAdmin();
    const raw = formToObject(formData);
    const parsed = z
      .object({
        label: z.string().trim().min(2, "Escribe el nombre del país").max(50),
        shortLabel: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(30).optional()),
        receivedText: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(80).optional()),
        clientPrefix: z.any().optional(),
        rateUnit: originRateUnitEnum.default("KG"),
        rateCurrency: originRateCurrencyEnum.default("USD"),
        ratePerKg: z.any().optional(),
        usdExchangeRate: z.any().optional(),
        color: originColorEnum.default("slate"),
      })
      .parse(raw);

    await prisma.shippingOrigin.findUniqueOrThrow({ where: { id } });
    const shortLabel = parsed.shortLabel ?? parsed.label;
    const receivedText = parsed.receivedText ?? `En bodega / ${shortLabel}`;
    const clientPrefix = cleanOriginPrefix(parsed.clientPrefix);
    const ratePerKg = parseOptionalRate(parsed.ratePerKg, 100000, "La tarifa general");
    const usdExchangeRate =
      parsed.rateCurrency === "USD" ? "1" : (parseOptionalRate(parsed.usdExchangeRate, 1000, "La tasa € → $") ?? "1.08");

    await prisma.shippingOrigin.update({
      where: { id },
      data: {
        label: parsed.label,
        shortLabel,
        receivedText,
        clientPrefix,
        rateUnit: parsed.rateUnit,
        rateCurrency: parsed.rateCurrency,
        ratePerKg,
        usdExchangeRate,
        color: parsed.color,
      },
    });
    revalidateOrigins();
  });
}

export async function saveWarehouseTariff(input: {
  originId: string;
  rateUnit: "KG" | "CBM" | "CUFT";
  rateCurrency: "USD" | "EUR";
  ratePerKg: string;
  usdExchangeRate?: string;
}) {
  return safe(async () => {
    await requireAdmin();
    const parsed = z
      .object({
        originId: z.string().min(1),
        rateUnit: originRateUnitEnum,
        rateCurrency: originRateCurrencyEnum,
        ratePerKg: z.string(),
        usdExchangeRate: z.string().optional(),
      })
      .parse(input);

    const row = await prisma.shippingOrigin.findUniqueOrThrow({ where: { id: parsed.originId } });
    const ratePerKg = parseOptionalRate(parsed.ratePerKg, 100000, "La tarifa");
    const usdExchangeRate =
      parsed.rateCurrency === "USD"
        ? "1"
        : (parseOptionalRate(parsed.usdExchangeRate, 1000, "La tasa € → $") ?? "1.08");

    await prisma.shippingOrigin.update({
      where: { id: row.id },
      data: {
        rateUnit: parsed.rateUnit,
        rateCurrency: parsed.rateCurrency,
        ratePerKg,
        usdExchangeRate,
      },
    });
    revalidateOrigins();
    return {
      label: row.label,
      rateUnit: parsed.rateUnit,
      rateCurrency: parsed.rateCurrency,
      ratePerKg,
      usdExchangeRate,
    };
  });
}

export async function toggleShippingOrigin(id: string) {
  return safe(async () => {
    await requireAdmin();
    const row = await prisma.shippingOrigin.findUniqueOrThrow({ where: { id } });
    if (row.isActive) {
      const activeCount = await prisma.shippingOrigin.count({ where: { isActive: true } });
      if (activeCount <= 1) throw new AppError("GUARD", "Debe quedar al menos un origen activo.");
    }
    await prisma.shippingOrigin.update({ where: { id }, data: { isActive: !row.isActive } });
    revalidateOrigins();
  });
}

export async function deleteShippingOrigin(id: string) {
  return safe(async () => {
    await requireAdmin();
    const row = await prisma.shippingOrigin.findUniqueOrThrow({ where: { id } });
    const usedCount = await prisma.package.count({ where: { origin: row.code } });
    if (usedCount > 0) {
      throw new AppError("GUARD", `Hay ${usedCount} paquete(s) usando «${row.label}». Usa «Ocultar» en lugar de eliminar.`);
    }
    const activeCount = await prisma.shippingOrigin.count({ where: { isActive: true } });
    if (row.isActive && activeCount <= 1) {
      throw new AppError("GUARD", "Debe quedar al menos un origen activo.");
    }
    await prisma.shippingOrigin.delete({ where: { id } });
    revalidateOrigins();
  });
}
