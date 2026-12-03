"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma, type PackageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { clientProfileCodeMatch, resolveClientCode } from "@/lib/client-code";
import { nationalIdCandidates } from "@/lib/national-id";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { formToObject } from "@/lib/validators";
import { packageEditSchema, packageSchema } from "@/lib/package-schema";
import { computePackageQuote, defaultUnitForOrigin, normalizeRateCurrency, normalizeRateUnit, parsePreferentialRates, resolvePackageQuote } from "@/lib/package-pricing";
import { assertPackageTransition, packageTimestamps } from "@/lib/package-flow";
import { getPackageStatusLabel, lastFourTracking } from "@/lib/package-labels";
import { isEmailConfigured, sendPackageDeliveryEmail, sendPackagePaymentApprovedEmail, sendPackageStatusEmail, sendPaymentReminderEmail } from "@/lib/email";
import { DELIVERY_METHOD_LABEL, DELIVERY_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import Decimal from "decimal.js";
import { formatMultiCurrencyTotal } from "@/lib/package-pricing";
import { audit } from "@/services/audit.service";
import { getAllOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { IMAGE_STORAGE_URL_RE, STORAGE_KEY_RE, removeFile } from "@/lib/storage";

// ───────────── Búsqueda de clientes ─────────────

export type ClientHit = {
  id: string;
  clientCode: string;
  fullName: string;
  nationalId: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  packagesAtWarehouse: number;
};

// Selección MÍNIMA: bodega no necesita (ni debe ver) órdenes, pagos ni notas internas.
const hitSelect = {
  id: true,
  name: true,
  phone: true,
  profile: { select: { clientCode: true, nationalId: true, addressLine1: true, city: true, state: true } },
  _count: { select: { packages: { where: { status: { not: "DELIVERED" } } } } },
} satisfies Prisma.UserSelect;

type Row = Prisma.UserGetPayload<{ select: typeof hitSelect }>;

const toHit = (u: Row): ClientHit => ({
  id: u.id,
  clientCode: u.profile?.clientCode ?? "—",
  fullName: u.name,
  nationalId: u.profile?.nationalId ?? null,
  phone: u.phone,
  address: u.profile?.addressLine1 ?? null,
  city: u.profile?.city ?? null,
  state: u.profile?.state ?? null,
  packagesAtWarehouse: u._count.packages,
});

export async function searchClients(
  rawQuery: string,
): Promise<{ ok: true; clients: ClientHit[] } | { ok: false; error: string }> {
  let actor;
  try {
    actor = await requireRole(WAREHOUSE_ROLES);
  } catch {
    return { ok: false, error: "No autorizado" };
  }
  try {
    rateLimit(`wh-search:${actor.id}`, 120, 60_000);
  } catch {
    return { ok: false, error: "Demasiadas búsquedas seguidas. Espera un momento." };
  }

  const q = String(rawQuery ?? "").trim().slice(0, 60);
  if (q.length < 2) return { ok: true, clients: [] };

  const base = { role: "CLIENT" as const, deletedAt: null, isActive: true };
  const prefix = (await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } }))?.clientCodePrefix ?? "GS";

  // 1) Coincidencia EXACTA por índices únicos (código o cédula): instantánea
  // resolveClientCode entiende "1042", "cli 1042" y también códigos con otro prefijo (p. ej. antiguos "GS-1042")
  const exactOr: Prisma.UserWhereInput[] = [
    { profile: { nationalId: { in: nationalIdCandidates(q) } } },
    { profile: clientProfileCodeMatch(q, prefix) },
  ];

  const exact = await prisma.user.findMany({ where: { ...base, OR: exactOr }, select: hitSelect, take: 5 });
  if (exact.length > 0 || q.length < 3) return { ok: true, clients: exact.map(toHit) };

  // 2) Respaldo por nombre/teléfono (solo si no hubo coincidencia exacta)
  const digits = q.replace(/\D/g, "");
  const fuzzy = await prisma.user.findMany({
    where: {
      ...base,
      OR: [{ name: { contains: q, mode: "insensitive" } }, ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : [])],
    },
    select: hitSelect,
    orderBy: { name: "asc" },
    take: 8,
  });
  return { ok: true, clients: fuzzy.map(toHit) };
}

// ───────────── Sincronización: revalidar todas las vistas que muestran paquetes ─────────────

/** Que el cliente vea el cambio al instante en /portal, en el detalle del paquete y en el seguimiento de su orden. */
function revalidatePackageViews(orderIds: (string | null | undefined)[] = [], clientId?: string) {
  revalidatePath("/portal");
  revalidatePath("/portal/paquetes/[packageId]", "page");
  revalidatePath("/o/[token]", "page"); // seguimiento público de órdenes (cualquier token)
  revalidatePath("/admin");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/packages");
  revalidatePath("/admin/clients");
  revalidatePath("/bodega");
  revalidatePath("/bodega/paquetes");
  if (clientId) {
    revalidatePath(`/bodega/clientes/${clientId}`);
    revalidatePath(`/admin/clients/${clientId}`);
  }
  for (const id of new Set(orderIds.filter(Boolean) as string[])) revalidatePath(`/admin/orders/${id}`);
}

/** Órdenes a las que se puede vincular un paquete: activas (cotizadas, aprobadas, compradas o en tránsito). */
const LINKABLE_ORDER_STATUSES = ["QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT"] as const;

export type ClientOrderOption = { id: string; number: number; status: string; summary: string };

/** Resumen corto de productos (sin precios): «Vestido ×1, Bolso ×2 (+3 más)». */
function summarizeItems(items: { title: string; quantity: number }[]) {
  const shown = items.slice(0, 2).map((i) => `${i.title} ×${i.quantity}`).join(", ");
  return items.length > 2 ? `${shown} (+${items.length - 2} más)` : shown || "Sin productos";
}

/**
 * Órdenes activas de un cliente para el selector «Vincular a una orden». El cliente se indica por id (ficha de bodega)
 * o por Código de Cliente (panel admin). `includeOrderId` mantiene visible la orden ya vinculada al editar.
 */
export async function getClientOrderOptions(input: { clientId?: string; clientCode?: string; includeOrderId?: string }) {
  try {
    const actor = await requireRole(WAREHOUSE_ROLES);
    rateLimit(`wh-orders:${actor.id}`, 120, 60_000);
  } catch {
    return { ok: false as const, error: "No autorizado" };
  }
  const parsed = z
    .object({ clientId: z.string().min(1).optional(), clientCode: z.string().trim().min(2).max(20).optional(), includeOrderId: z.string().min(1).optional() })
    .safeParse(input);
  if (!parsed.success || (!parsed.data.clientId && !parsed.data.clientCode)) {
    return { ok: true as const, clientLabel: null, orders: [] as ClientOrderOption[], preferentialRates: {} as Record<string, string> };
  }

  const prefix = (await getSettings()).clientCodePrefix;
  const clientWhere = {
    role: "CLIENT" as const,
    deletedAt: null,
    isActive: true,
    ...(parsed.data.clientId ? { id: parsed.data.clientId } : { profile: clientProfileCodeMatch(parsed.data.clientCode ?? "", prefix) }),
  };

  let client: { id: string; name: string; profile?: { preferentialRates?: unknown } | null } | null = null;
  try {
    client = await prisma.user.findFirst({
      where: clientWhere,
      select: { id: true, name: true, profile: { select: { preferentialRates: true } } },
    });
  } catch {
    client = await prisma.user.findFirst({
      where: clientWhere,
      select: { id: true, name: true },
    });
  }
  if (!client) {
    return { ok: true as const, clientLabel: null, orders: [] as ClientOrderOption[], preferentialRates: {} as Record<string, string> };
  }

  const orders = await prisma.order.findMany({
    where: { clientId: client.id, OR: [{ status: { in: [...LINKABLE_ORDER_STATUSES] } }, ...(parsed.data.includeOrderId ? [{ id: parsed.data.includeOrderId }] : [])] },
    orderBy: { number: "desc" },
    take: 25,
    // Solo títulos y cantidades: bodega no ve precios ni totales
    select: { id: true, number: true, status: true, items: { where: { status: { notIn: ["REJECTED", "UNAVAILABLE"] } }, orderBy: { position: "asc" }, select: { title: true, quantity: true } } },
  });
  return {
    ok: true as const,
    clientLabel: client.name,
    preferentialRates: parsePreferentialRates(client.profile?.preferentialRates),
    orders: orders.map((o) => ({ id: o.id, number: o.number, status: o.status, summary: summarizeItems(o.items) })) as ClientOrderOption[],
  };
}

/** Comprueba que la orden es del cliente y está activa (o ya era la vinculada). */
async function assertLinkableOrder(tx: Prisma.TransactionClient, orderId: string, clientId: string, currentOrderId?: string | null) {
  const o = await tx.order.findFirst({ where: { id: orderId, clientId }, select: { id: true, status: true } });
  if (!o) throw new AppError("VALIDATION", "Esa orden no pertenece a este cliente.");
  if (o.id !== currentOrderId && !(LINKABLE_ORDER_STATUSES as readonly string[]).includes(o.status)) {
    throw new AppError("VALIDATION", "Solo puedes vincular órdenes activas (cotizadas, aprobadas, compradas o en tránsito).");
  }
  return o.id;
}

/** Calcula los campos de tarifa/cotización a guardar en Package tomando la tarifa general de la bodega en Ajustes. */
async function buildQuoteData(input: {
  origin: string;
  weightKg?: string | null;
  volumeAmount?: string | null;
  lengthCm?: string | null;
  widthCm?: string | null;
  heightCm?: string | null;
  customRatePerKg?: string | null;
}) {
  const origins = await getAllOrigins();
  const originCfg = origins.find((o) => o.code.toUpperCase() === input.origin.toUpperCase());

  const rateUnit = normalizeRateUnit(originCfg?.rateUnit ?? defaultUnitForOrigin(input.origin), input.origin);
  const rateCurrency = normalizeRateCurrency(originCfg?.rateCurrency, input.origin);
  // Si se ingresó una tarifa preferencial manual para este paquete se guarda; si no, queda null (= usa tarifa general de Ajustes)
  const customRate = input.customRatePerKg?.trim() ? input.customRatePerKg.trim() : null;
  const effectiveRate = customRate ?? originCfg?.ratePerKg ?? null;
  const rateExchangeToUsd = rateCurrency === "USD" ? "1" : (originCfg?.usdExchangeRate ?? "1.08");

  const quote = computePackageQuote({
    rateUnit,
    weightKg: input.weightKg,
    volumeAmount: input.volumeAmount,
    lengthCm: input.lengthCm,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
    ratePerKg: effectiveRate,
    rateCurrency,
    exchangeToUsd: rateExchangeToUsd,
    originCode: input.origin,
  });

  return {
    rateUnit: effectiveRate ? rateUnit : null,
    rateCurrency: effectiveRate ? rateCurrency : null,
    ratePerKg: customRate,
    rateExchangeToUsd: effectiveRate ? rateExchangeToUsd : null,
    quotedUsd: quote ? quote.totalUsd : null,
  };
}

// ───────────── Registro de paquetes ─────────────

/**
 * Registra un paquete recibido. El cliente se identifica por `clientId` (bodega, desde su ficha)
 * o por `clientCode` (panel admin: basta el Código de Cliente).
 * Estado «Por recibir» = el shopper ya compró y espera que llegue. Cuando llega, se registra la MISMA guía
 * y se COMPLETA ese registro (peso, medidas, estado) en lugar de crear un duplicado.
 */
export async function registerPackage(formData: FormData) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const p = packageSchema.parse(formToObject(formData));

    const prefix = (await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } }))?.clientCodePrefix ?? "GS";
    const client = await prisma.user.findFirst({
      where: {
        role: "CLIENT", deletedAt: null, isActive: true,
        ...(p.clientId ? { id: p.clientId } : { profile: clientProfileCodeMatch(p.clientCode ?? "", prefix) }),
      },
      select: { id: true, name: true, profile: { select: { clientCode: true } } },
    });
    if (!client) throw new AppError("NOT_FOUND", "No existe un cliente activo con ese código.");

    try {
      const result = await prisma.$transaction(async (tx) => {
        const now = new Date();
        const existing = await tx.package.findUnique({
          where: { clientId_trackingCode: { clientId: client.id, trackingCode: p.trackingCode } },
        });
        if (existing && existing.status !== "PRE_ALERT") {
          throw new AppError("DUPLICATE", "Esa guía ya está registrada para este cliente.");
        }
        const isPre = p.initialStatus === "PRE_ALERT";
        const origin = p.origin ?? (await getSettings(tx)).defaultPackageOrigin;
        const orderId = p.orderId ? await assertLinkableOrder(tx, p.orderId, client.id, existing?.orderId) : existing?.orderId ?? null;
        if (existing && isPre) {
          throw new AppError("DUPLICATE", "Esa guía ya está registrada como «Por recibir» para este cliente.");
        }

        const effectiveWeight = p.weightKg ?? existing?.weightKg?.toString() ?? null;
        const effectiveVol = p.volumeAmount ?? existing?.volumeAmount?.toString() ?? null;
        const effectiveLen = p.lengthCm ?? existing?.lengthCm?.toString() ?? null;
        const effectiveWid = p.widthCm ?? existing?.widthCm?.toString() ?? null;
        const effectiveHei = p.heightCm ?? existing?.heightCm?.toString() ?? null;
        const quoteData = await buildQuoteData({
          origin,
          weightKg: effectiveWeight,
          volumeAmount: effectiveVol,
          lengthCm: effectiveLen,
          widthCm: effectiveWid,
          heightCm: effectiveHei,
          customRatePerKg: p.ratePerKg ?? existing?.ratePerKg?.toString() ?? null,
        });

        const data = {
          carrier: p.carrier ?? existing?.carrier ?? null,
          lotNumber: p.lotNumber ?? existing?.lotNumber ?? null,
          description: p.description ?? existing?.description ?? null,
          store: p.store ?? existing?.store ?? null,
          packageCount: p.packageCount ?? existing?.packageCount ?? 1,
          photoUrl: p.photoUrl ?? existing?.photoUrl ?? null,
          photoKey: p.photoKey ?? existing?.photoKey ?? null,
          weightKg: p.weightKg ?? existing?.weightKg ?? null,
          volumeAmount: p.volumeAmount ?? existing?.volumeAmount ?? null,
          lengthCm: p.lengthCm ?? existing?.lengthCm ?? null,
          widthCm: p.widthCm ?? existing?.widthCm ?? null,
          heightCm: p.heightCm ?? existing?.heightCm ?? null,
          ...quoteData,
          shipmentType: p.shipmentType,
          origin,
          orderId,
          status: p.initialStatus,
          receivedAt: isPre ? null : now,
          readyForPickupAt: p.initialStatus === "READY_FOR_PICKUP" ? now : null,
          estimatedArrivalDate: p.estimatedArrivalDate ?? existing?.estimatedArrivalDate ?? null,
          notes: p.notes ?? existing?.notes ?? null,
          receivedById: isPre ? null : actor.id,
        };

        const pkg = existing
          ? await tx.package.update({
              where: { id: existing.id },
              data: { ...data, history: { create: { fromStatus: "PRE_ALERT", toStatus: p.initialStatus, changedById: actor.id, note: "Llegó a bodega (estaba por recibir)" } } },
            })
          : await tx.package.create({
              data: {
                ...data,
                clientId: client.id,
                trackingCode: p.trackingCode,
                history: { create: { fromStatus: null, toStatus: p.initialStatus, changedById: actor.id, note: isPre ? "Compra registrada: por recibir" : "Registrado por bodega" } },
              },
            });

        await audit(tx, {
          actorId: actor.id,
          action: existing ? "package.arrived" : isPre ? "package.expected" : "package.received",
          entity: "Package",
          entityId: pkg.id,
          after: { clientCode: client.profile?.clientCode ?? null, trackingCode: p.trackingCode, status: p.initialStatus, origin, orderId },
        });
        return { pkg, claimed: !!existing };
      });

      revalidatePackageViews([result.pkg.orderId], client.id);
      await notifyPackagesStatusEmails([result.pkg.id], p.initialStatus);
      return {
        packageId: result.pkg.id,
        trackingCode: result.pkg.trackingCode,
        clientLabel: `${client.profile?.clientCode ?? ""} ${client.name}`.trim(),
        claimed: result.claimed,
      };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Esa guía ya está registrada para este cliente.");
      }
      throw e;
    }
  });
}

/** ADMIN: mueve un paquete a otro cliente usando SOLO su Código de Cliente. */
export async function reassignPackage(packageId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireRole(["ADMIN"]);
    const raw = z.string().trim().min(2, "Escribe el código del cliente").max(20).parse(formData.get("clientCode"));
    const prefix = (await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } }))?.clientCodePrefix ?? "GS";
    const code = resolveClientCode(raw, prefix);

    const target = await prisma.user.findFirst({
      where: { role: "CLIENT", deletedAt: null, isActive: true, profile: clientProfileCodeMatch(raw, prefix) },
      select: { id: true, name: true, profile: { select: { clientCode: true } } },
    });
    if (!target) throw new AppError("NOT_FOUND", `No existe un cliente activo con el código ${code}.`);
    const targetCode = target.profile?.clientCode ?? code;

    let previous = null as { clientId: string; orderId: string | null } | null; // (cast: se asigna dentro de la transacción)
    try {
      await prisma.$transaction(async (tx) => {
        const pkg = await tx.package.findUniqueOrThrow({ where: { id: packageId }, select: { id: true, clientId: true, status: true, orderId: true } });
        if (pkg.clientId === target.id) throw new AppError("NOOP", "El paquete ya pertenece a ese cliente.");
        previous = pkg;
        await tx.package.update({
          where: { id: packageId },
          data: {
            clientId: target.id,
            orderId: null, // la orden era del cliente anterior: se desvincula
            history: { create: { fromStatus: pkg.status, toStatus: pkg.status, changedById: admin.id, note: `Reasignado al cliente ${targetCode}` } },
          },
        });
        await audit(tx, {
          actorId: admin.id, action: "package.reassigned", entity: "Package", entityId: packageId,
          before: { clientId: pkg.clientId }, after: { clientId: target.id, clientCode: targetCode },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ese cliente ya tiene un paquete con la misma guía.");
      }
      throw e;
    }
    revalidatePackageViews([previous?.orderId], target.id);
    if (previous) revalidatePath(`/bodega/clientes/${previous.clientId}`);
  });
}

// ───────────── Cambio de estado (individual y masivo) ─────────────

const statusEnum = z.enum(["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP", "DELIVERED"]);

export async function updatePackageStatus(packageId: string, status: PackageStatus) {
  return bulkUpdatePackageStatus({ ids: [packageId], status });
}

/** Devuelve cuántos cambió y cuáles omitió (con el motivo). */
export async function bulkUpdatePackageStatus(input: { ids: string[]; status: PackageStatus }) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const status = statusEnum.parse(input.status);
    const ids = z.array(z.string().min(1)).min(1, "Selecciona al menos un paquete").max(200, "Máximo 200 paquetes por vez").parse(input.ids);

    const result = await prisma.$transaction(async (tx) => {
      const pkgs = await tx.package.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, trackingCode: true, orderId: true, clientId: true } });
      const valid: typeof pkgs = [];
      const skipped: { trackingCode: string; reason: string }[] = [];
      for (const pkg of pkgs) {
        try {
          assertPackageTransition(actor.role, pkg.status, status);
          valid.push(pkg);
        } catch (e) {
          skipped.push({ trackingCode: pkg.trackingCode, reason: e instanceof AppError ? e.message : "No permitido" });
        }
      }
      if (valid.length > 0) {
        await tx.package.updateMany({ where: { id: { in: valid.map((v) => v.id) } }, data: { status, ...packageTimestamps(status) } });
        if (status !== "PRE_ALERT") {
          // Si venían de "Por recibir", ahora ya pasaron por bodega: se fija la fecha de recepción
          await tx.package.updateMany({ where: { id: { in: valid.map((v) => v.id) }, receivedAt: null }, data: { receivedAt: new Date() } });
        }
        await tx.packageStatusHistory.createMany({
          data: valid.map((v) => ({ packageId: v.id, fromStatus: v.status, toStatus: status, changedById: actor.id })),
        });
        await audit(tx, {
          actorId: actor.id,
          action: "package.status_changed",
          entity: "Package",
          entityId: valid[0].id,
          after: { status, count: valid.length, ids: valid.map((v) => v.id) },
        });
      }
      return { updated: valid.length, skipped, orderIds: valid.map((v) => v.orderId), clientIds: valid.map((v) => v.clientId) };
    });

    revalidatePackageViews(result.orderIds);
    for (const id of new Set(result.clientIds)) {
      revalidatePath(`/bodega/clientes/${id}`);
      revalidatePath(`/admin/clients/${id}`);
    }
    const emailInfo = result.updated > 0 ? await notifyPackagesStatusEmails(ids, status) : { sent: 0, skippedNoEmail: 0, failed: 0 };
    return { updated: result.updated, skipped: result.skipped, emailInfo };
  });
}

// ───────────── Edición de un paquete ya registrado ─────────────

/** Edita los datos de un paquete (origen, orden vinculada, peso, medidas, notas…). El estado se cambia con los controles de estado. */
export async function updatePackage(packageId: string, formData: FormData) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const p = packageEditSchema.parse(formToObject(formData));

    try {
      const result = await prisma.$transaction(async (tx) => {
        const pkg = await tx.package.findUniqueOrThrow({ where: { id: packageId } });
        const orderId = p.orderId ? await assertLinkableOrder(tx, p.orderId, pkg.clientId, pkg.orderId) : null;
        const quoteData = await buildQuoteData({
          origin: p.origin,
          weightKg: p.weightKg ?? null,
          volumeAmount: p.volumeAmount ?? null,
          lengthCm: p.lengthCm ?? null,
          widthCm: p.widthCm ?? null,
          heightCm: p.heightCm ?? null,
          customRatePerKg: p.ratePerKg ?? null,
        });

        const updated = await tx.package.update({
          where: { id: packageId },
          data: {
            trackingCode: p.trackingCode,
            carrier: p.carrier ?? null,
            lotNumber: p.lotNumber ?? null,
            description: p.description ?? null,
            store: p.store ?? null,
            packageCount: p.packageCount,
            photoUrl: p.photoUrl ?? null,
            photoKey: p.photoKey ?? null,
            origin: p.origin,
            orderId,
            weightKg: p.weightKg ?? null,
            volumeAmount: p.volumeAmount ?? null,
            lengthCm: p.lengthCm ?? null,
            widthCm: p.widthCm ?? null,
            heightCm: p.heightCm ?? null,
            ...quoteData,
            shipmentType: p.shipmentType,
            estimatedArrivalDate: p.estimatedArrivalDate ?? null,
            notes: p.notes ?? null,
          },
        });
        await audit(tx, {
          actorId: actor.id,
          action: "package.updated",
          entity: "Package",
          entityId: packageId,
          before: { orderId: pkg.orderId, origin: pkg.origin, trackingCode: pkg.trackingCode },
          after: { orderId, origin: p.origin, trackingCode: p.trackingCode },
        });
        return { clientId: updated.clientId, orderIds: [pkg.orderId, updated.orderId], oldPhotoKey: pkg.photoKey && pkg.photoKey !== (p.photoKey ?? null) ? pkg.photoKey : null };
      });
      if (result.oldPhotoKey) await removeFile(result.oldPhotoKey);
      revalidatePackageViews(result.orderIds, result.clientId);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ese cliente ya tiene un paquete con esa guía.");
      }
      throw e;
    }
  });
}

// ───────────── Sub-paquetes adicionales (tracking individual + múltiples fotos) ─────────────

const pieceImageSchema = z.object({
  url: z.string().trim().regex(IMAGE_STORAGE_URL_RE, "Imagen no válida"),
  fileKey: z.string().trim().regex(STORAGE_KEY_RE, "Clave de archivo no válida"),
});

const pieceInputSchema = z.object({
  trackingCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Escribe el número de tracking del paquete")
    .max(80, "El tracking es demasiado largo")
    .regex(/^[A-Z0-9._-]+$/, "El tracking solo puede contener letras, números, guiones o puntos"),
  description: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(160).optional()),
  images: z.array(pieceImageSchema).min(1, "Adjunta al menos una imagen del paquete").max(10, "Máximo 10 imágenes por paquete"),
});

export async function addPackagePiece(
  packageId: string,
  input: { trackingCode: string; description?: string; images: { url: string; fileKey: string }[] },
) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const parsed = pieceInputSchema.parse(input);

    const result = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.findUniqueOrThrow({
        where: { id: packageId },
        select: { id: true, clientId: true, orderId: true, packageCount: true },
      });

      const piece = await tx.packagePiece.create({
        data: {
          packageId: pkg.id,
          trackingCode: parsed.trackingCode,
          description: parsed.description ?? null,
          images: {
            create: parsed.images.map((img, idx) => ({
              position: idx,
              url: img.url,
              fileKey: img.fileKey,
            })),
          },
        },
        include: { images: { orderBy: { position: "asc" }, select: { id: true, url: true, fileKey: true } } },
      });

      const totalPieces = await tx.packagePiece.count({ where: { packageId: pkg.id } });
      if (totalPieces > pkg.packageCount) {
        await tx.package.update({ where: { id: pkg.id }, data: { packageCount: totalPieces } });
      }

      await audit(tx, {
        actorId: actor.id,
        action: "package.piece_added",
        entity: "Package",
        entityId: pkg.id,
        after: { pieceId: piece.id, trackingCode: piece.trackingCode, imagesCount: parsed.images.length },
      });

      return { piece, clientId: pkg.clientId, orderId: pkg.orderId };
    });

    revalidatePackageViews([result.orderId], result.clientId);
    return {
      piece: {
        id: result.piece.id,
        trackingCode: result.piece.trackingCode,
        description: result.piece.description,
        images: result.piece.images,
      },
    };
  });
}

export async function updatePackagePiece(
  pieceId: string,
  input: { trackingCode: string; description?: string; images: { url: string; fileKey: string }[] },
) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const parsed = pieceInputSchema.parse(input);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.packagePiece.findUniqueOrThrow({
        where: { id: pieceId },
        include: {
          images: true,
          package: { select: { id: true, clientId: true, orderId: true } },
        },
      });

      const newKeys = new Set(parsed.images.map((i) => i.fileKey));
      const removedKeys = existing.images.map((i) => i.fileKey).filter((k) => !newKeys.has(k));

      await tx.packagePieceImage.deleteMany({ where: { pieceId } });
      const updated = await tx.packagePiece.update({
        where: { id: pieceId },
        data: {
          trackingCode: parsed.trackingCode,
          description: parsed.description ?? null,
          images: {
            create: parsed.images.map((img, idx) => ({
              position: idx,
              url: img.url,
              fileKey: img.fileKey,
            })),
          },
        },
        include: { images: { orderBy: { position: "asc" }, select: { id: true, url: true, fileKey: true } } },
      });

      await audit(tx, {
        actorId: actor.id,
        action: "package.piece_updated",
        entity: "Package",
        entityId: existing.package.id,
        after: { pieceId, trackingCode: updated.trackingCode, imagesCount: parsed.images.length },
      });

      return { piece: updated, removedKeys, clientId: existing.package.clientId, orderId: existing.package.orderId };
    });

    for (const k of result.removedKeys) await removeFile(k);
    revalidatePackageViews([result.orderId], result.clientId);
    return {
      piece: {
        id: result.piece.id,
        trackingCode: result.piece.trackingCode,
        description: result.piece.description,
        images: result.piece.images,
      },
    };
  });
}

export async function deletePackagePiece(pieceId: string) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.packagePiece.findUniqueOrThrow({
        where: { id: pieceId },
        include: {
          images: { select: { fileKey: true } },
          package: { select: { id: true, clientId: true, orderId: true } },
        },
      });

      await tx.packagePiece.delete({ where: { id: pieceId } });
      await audit(tx, {
        actorId: actor.id,
        action: "package.piece_deleted",
        entity: "Package",
        entityId: existing.package.id,
        before: { pieceId, trackingCode: existing.trackingCode },
      });

      return {
        keys: existing.images.map((i) => i.fileKey),
        clientId: existing.package.clientId,
        orderId: existing.package.orderId,
      };
    });

    for (const k of result.keys) await removeFile(k);
    revalidatePackageViews([result.orderId], result.clientId);
  });
}

/** ADMIN: elimina permanentemente un paquete creado por error (y limpia sus fotos en Cloudinary). */
export async function deletePackage(packageId: string) {
  return safe(async () => {
    const admin = await requireRole(["ADMIN"]);

    const result = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.findUniqueOrThrow({
        where: { id: packageId },
        select: {
          id: true,
          clientId: true,
          orderId: true,
          trackingCode: true,
          status: true,
          photoKey: true,
          pieces: { select: { images: { select: { fileKey: true } } } },
        },
      });

      const fileKeys: string[] = [];
      if (pkg.photoKey) fileKeys.push(pkg.photoKey);
      for (const pc of pkg.pieces) {
        for (const img of pc.images) {
          if (img.fileKey) fileKeys.push(img.fileKey);
        }
      }

      await tx.package.delete({ where: { id: pkg.id } });
      await audit(tx, {
        actorId: admin.id,
        action: "package.deleted",
        entity: "Package",
        entityId: pkg.id,
        before: { trackingCode: pkg.trackingCode, status: pkg.status, clientId: pkg.clientId, orderId: pkg.orderId },
      });

      return { clientId: pkg.clientId, orderId: pkg.orderId, trackingCode: pkg.trackingCode, fileKeys };
    });

    for (const k of result.fileKeys) await removeFile(k);
    revalidatePackageViews([result.orderId], result.clientId);
    return { trackingCode: result.trackingCode };
  });
}

// ───────────── Notificaciones automáticas por correo ─────────────

async function notifyPackagesStatusEmails(
  packageIds: string[],
  status: PackageStatus,
): Promise<{ sent: number; skippedNoEmail: number; failed: number; lastError?: string }> {
  if (status === "PRE_ALERT") return { sent: 0, skippedNoEmail: 0, failed: 0 };
  if (!isEmailConfigured() || packageIds.length === 0) {
    return { sent: 0, skippedNoEmail: 0, failed: 0, lastError: !isEmailConfigured() ? "Correo no configurado" : undefined };
  }
  try {
    const [settings, origins, pkgs] = await Promise.all([
      getSettings(),
      getAllOrigins(),
      prisma.package.findMany({
        where: { id: { in: packageIds } },
        select: {
          trackingCode: true,
          origin: true,
          photoUrl: true,
          weightKg: true,
          volumeAmount: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
          rateUnit: true,
          rateCurrency: true,
          ratePerKg: true,
          rateExchangeToUsd: true,
          client: { select: { name: true, email: true, profile: { select: { preferentialRates: true } } } },
        },
      }),
    ]);
    let sent = 0;
    let skippedNoEmail = 0;
    let failed = 0;
    let lastError: string | undefined;

    const withEmail = pkgs.filter((p) => {
      if (!p.client.email?.trim()) {
        skippedNoEmail++;
        return false;
      }
      return true;
    });

    const results = await Promise.allSettled(
      withEmail.map((p) => {
        const originCfg = origins.find((o) => o.code === p.origin);
        const quote = resolvePackageQuote(
          {
            origin: p.origin,
            weightKg: p.weightKg?.toString(),
            volumeAmount: p.volumeAmount?.toString(),
            lengthCm: p.lengthCm?.toString(),
            widthCm: p.widthCm?.toString(),
            heightCm: p.heightCm?.toString(),
            rateUnit: p.rateUnit,
            rateCurrency: p.rateCurrency,
            ratePerKg: p.ratePerKg?.toString(),
            rateExchangeToUsd: p.rateExchangeToUsd?.toString(),
          },
          origins,
          p.client.profile?.preferentialRates,
        );
        return sendPackageStatusEmail({
          to: p.client.email,
          clientName: p.client.name,
          businessName: settings.businessName,
          trackingCode: p.trackingCode,
          last4: lastFourTracking(p.trackingCode),
          statusLabel: getPackageStatusLabel(status, p.origin, origins),
          originLabel: originCfg?.label ?? p.origin,
          amountFormatted: quote?.formattedTotal ?? null,
          photoUrl: p.photoUrl,
          isReadyForPickup: status === "READY_FOR_PICKUP",
        });
      }),
    );

    for (const r of results) {
      if (r.status === "fulfilled" && r.value?.sent) {
        sent++;
      } else {
        failed++;
        lastError =
          r.status === "fulfilled"
            ? r.value && !r.value.sent
              ? r.value.error
              : "No se pudo enviar el correo"
            : String(r.reason);
      }
    }
    return { sent, skippedNoEmail, failed, lastError };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[notifyPackagesStatusEmails]", msg);
    return { sent: 0, skippedNoEmail: 0, failed: 1, lastError: msg };
  }
}

// ───────────── Control de pago en paquetes (ADMIN) ─────────────

export async function updatePackagePaymentStatus(packageId: string, paymentStatus: "UNPAID" | "PAID") {
  return safe(async () => {
    const admin = await requireRole(["ADMIN"]);
    const nextStatus = z.enum(["UNPAID", "PAID"]).parse(paymentStatus);

    const result = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.findUniqueOrThrow({
        where: { id: packageId },
        select: {
          id: true,
          clientId: true,
          orderId: true,
          trackingCode: true,
          origin: true,
          weightKg: true,
          volumeAmount: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
          rateUnit: true,
          rateCurrency: true,
          ratePerKg: true,
          rateExchangeToUsd: true,
          paymentStatus: true,
          client: { select: { name: true, email: true } },
        },
      });

      await tx.package.update({
        where: { id: pkg.id },
        data: {
          paymentStatus: nextStatus,
          paidAt: nextStatus === "PAID" ? new Date() : null,
          ...(nextStatus === "UNPAID" ? { paymentProofNote: null } : {}),
        },
      });

      await audit(tx, {
        actorId: admin.id,
        action: "package.payment_updated",
        entity: "Package",
        entityId: pkg.id,
        before: { paymentStatus: pkg.paymentStatus },
        after: { paymentStatus: nextStatus },
      });

      return pkg;
    });

    revalidatePackageViews([result.orderId], result.clientId);

    if (nextStatus === "PAID" && result.client.email && isEmailConfigured()) {
      const [settings, origins] = await Promise.all([getSettings(), getAllOrigins()]);
      const quote = resolvePackageQuote(
        {
          origin: result.origin,
          weightKg: result.weightKg?.toString(),
          volumeAmount: result.volumeAmount?.toString(),
          lengthCm: result.lengthCm?.toString(),
          widthCm: result.widthCm?.toString(),
          heightCm: result.heightCm?.toString(),
          rateUnit: result.rateUnit,
          rateCurrency: result.rateCurrency,
          ratePerKg: result.ratePerKg?.toString(),
          rateExchangeToUsd: result.rateExchangeToUsd?.toString(),
        },
        origins,
      );
      await sendPackagePaymentApprovedEmail({
        to: result.client.email,
        clientName: result.client.name,
        businessName: settings.businessName,
        trackingCode: result.trackingCode,
        last4: lastFourTracking(result.trackingCode),
        amountFormatted: quote?.formattedTotal ?? null,
      });
    }

    return { trackingCode: result.trackingCode, paymentStatus: nextStatus };
  });
}

// ───────────── Avance masivo por Lote / Consolidado ─────────────

export async function advanceLotStatus(input: { lotNumber: string; status: PackageStatus }) {
  return safe(async () => {
    await requireRole(WAREHOUSE_ROLES);
    const lot = z.string().trim().min(1, "Selecciona un lote").max(60).parse(input.lotNumber);
    const status = statusEnum.parse(input.status);

    const pkgs = await prisma.package.findMany({
      where: { lotNumber: { equals: lot, mode: "insensitive" }, status: { not: "DELIVERED" } },
      select: { id: true },
      take: 200,
    });
    if (pkgs.length === 0) {
      throw new AppError("NOT_FOUND", `No hay paquetes activos en el lote ${lot}.`);
    }
    const res = await bulkUpdatePackageStatus({ ids: pkgs.map((p) => p.id), status });
    if (!res.ok) throw new AppError("VALIDATION", res.error);
    return { lotNumber: lot, updated: res.updated, skipped: res.skipped };
  });
}

/** Recepción rápida de una pre-alerta: completa peso/medidas y pasa a RECEIVED_AT_WAREHOUSE en un solo paso. */
export async function receivePreAlert(packageId: string, formData: FormData) {
  return safe(async () => {
    const actor = await requireRole(WAREHOUSE_ROLES);
    const p = packageEditSchema.parse(formToObject(formData));

    try {
      const result = await prisma.$transaction(async (tx) => {
        const pkg = await tx.package.findUniqueOrThrow({ where: { id: packageId } });
        if (pkg.status !== "PRE_ALERT") {
          throw new AppError("GUARD", "Este paquete ya fue recibido en bodega.");
        }
        const orderId = p.orderId ? await assertLinkableOrder(tx, p.orderId, pkg.clientId, pkg.orderId) : null;
        const now = new Date();
        const quoteData = await buildQuoteData({
          origin: p.origin,
          weightKg: p.weightKg ?? null,
          volumeAmount: p.volumeAmount ?? null,
          lengthCm: p.lengthCm ?? null,
          widthCm: p.widthCm ?? null,
          heightCm: p.heightCm ?? null,
          customRatePerKg: p.ratePerKg ?? null,
        });

        const updated = await tx.package.update({
          where: { id: packageId },
          data: {
            trackingCode: p.trackingCode,
            carrier: p.carrier ?? null,
            lotNumber: p.lotNumber ?? null,
            description: p.description ?? null,
            store: p.store ?? null,
            packageCount: p.packageCount,
            photoUrl: p.photoUrl ?? null,
            photoKey: p.photoKey ?? null,
            origin: p.origin,
            orderId,
            weightKg: p.weightKg ?? null,
            volumeAmount: p.volumeAmount ?? null,
            lengthCm: p.lengthCm ?? null,
            widthCm: p.widthCm ?? null,
            heightCm: p.heightCm ?? null,
            ...quoteData,
            shipmentType: p.shipmentType,
            estimatedArrivalDate: p.estimatedArrivalDate ?? null,
            notes: p.notes ?? null,
            status: "RECEIVED_AT_WAREHOUSE",
            receivedAt: now,
            receivedById: actor.id,
            history: {
              create: {
                fromStatus: "PRE_ALERT",
                toStatus: "RECEIVED_AT_WAREHOUSE",
                changedById: actor.id,
                note: "Pre-alerta recibida en bodega",
              },
            },
          },
        });

        await audit(tx, {
          actorId: actor.id,
          action: "package.arrived",
          entity: "Package",
          entityId: packageId,
          before: { status: pkg.status, trackingCode: pkg.trackingCode },
          after: { status: "RECEIVED_AT_WAREHOUSE", trackingCode: updated.trackingCode, weightKg: p.weightKg, origin: p.origin },
        });
        return { clientId: updated.clientId, orderIds: [pkg.orderId, updated.orderId], trackingCode: updated.trackingCode };
      });
      revalidatePackageViews(result.orderIds, result.clientId);
      await notifyPackagesStatusEmails([packageId], "RECEIVED_AT_WAREHOUSE");
      return { trackingCode: result.trackingCode };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ese cliente ya tiene un paquete con esa guía.");
      }
      throw e;
    }
  });
}

// ───────────── Gestión de retiro / delivery / envío nacional (ADMIN) ─────────────

const manageDeliverySchema = z.object({
  packageId: z.string().min(1),
  method: z.enum(["PICKUP", "DELIVERY", "NATIONAL_SHIPPING"]).nullable(),
  status: z.enum(["REQUESTED", "CONFIRMED", "COMPLETED"]).nullable(),
  agency: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(80).nullable().optional()),
  address: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(300).nullable().optional()),
  notes: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(300).nullable().optional()),
});

export async function managePackageDelivery(input: {
  packageId: string;
  method: "PICKUP" | "DELIVERY" | "NATIONAL_SHIPPING" | null;
  status: "REQUESTED" | "CONFIRMED" | "COMPLETED" | null;
  agency?: string | null;
  address?: string | null;
  notes?: string | null;
}) {
  return safe(async () => {
    const admin = await requireRole(["ADMIN"]);
    const d = manageDeliverySchema.parse(input);

    const result = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.findUniqueOrThrow({
        where: { id: d.packageId },
        select: {
          id: true,
          clientId: true,
          orderId: true,
          trackingCode: true,
          deliveryMethod: true,
          deliveryStatus: true,
          client: { select: { name: true, email: true } },
        },
      });

      const cleared = !d.method;
      const nextStatus = cleared ? null : d.status ?? "CONFIRMED";

      await tx.package.update({
        where: { id: pkg.id },
        data: {
          deliveryMethod: cleared ? null : d.method,
          deliveryStatus: nextStatus,
          deliveryAgency: cleared || d.method === "PICKUP" ? null : d.agency ?? null,
          deliveryAddress: cleared || d.method === "PICKUP" ? null : d.address ?? null,
          deliveryNotes: cleared ? null : d.notes ?? null,
          ...(cleared ? { deliveryRequestedAt: null } : {}),
        },
      });

      await audit(tx, {
        actorId: admin.id,
        action: "package.delivery_updated",
        entity: "Package",
        entityId: pkg.id,
        before: { deliveryMethod: pkg.deliveryMethod, deliveryStatus: pkg.deliveryStatus },
        after: { deliveryMethod: d.method, deliveryStatus: nextStatus, agency: d.agency ?? null },
      });

      return { pkg, nextMethod: d.method, nextStatus };
    });

    revalidatePackageViews([result.pkg.orderId], result.pkg.clientId);

    if (
      result.nextMethod &&
      (result.nextStatus === "CONFIRMED" || result.nextStatus === "COMPLETED") &&
      result.pkg.client.email &&
      isEmailConfigured()
    ) {
      const settings = await getSettings();
      await sendPackageDeliveryEmail({
        to: result.pkg.client.email,
        clientName: result.pkg.client.name,
        businessName: settings.businessName,
        trackingCode: result.pkg.trackingCode,
        last4: lastFourTracking(result.pkg.trackingCode),
        methodLabel: DELIVERY_METHOD_LABEL[result.nextMethod],
        statusLabel: DELIVERY_STATUS_LABEL[result.nextStatus],
        agency: d.agency ?? null,
        address: d.address ?? null,
        notes: d.notes ?? null,
      });
    }

    return { trackingCode: result.pkg.trackingCode, deliveryStatus: result.nextStatus };
  });
}

// ───────────── Aviso / recordatorio de cobro por correo (ADMIN) ─────────────

export async function sendPackagePaymentReminder(input: { packageId?: string; clientId?: string }) {
  return safe(async () => {
    const admin = await requireRole(["ADMIN"]);
    rateLimit(`pay-reminder:${admin.id}`, 30, 10 * 60_000);

    if (!isEmailConfigured()) {
      throw new AppError("CONFIG", "El envío de correos no está configurado en el servidor (GMAIL_USER / GMAIL_APP_PASSWORD).");
    }

    const packageId = input.packageId?.trim();
    const clientId = input.clientId?.trim();
    if (!packageId && !clientId) {
      throw new AppError("VALIDATION", "Indica un paquete o un cliente para enviar el aviso.");
    }

    const where: Prisma.PackageWhereInput = packageId
      ? { id: packageId }
      : { clientId, status: { notIn: ["PRE_ALERT", "DELIVERED"] }, paymentStatus: { not: "PAID" } };

    const [settings, origins, accounts, pkgs] = await Promise.all([
      getSettings(),
      getAllOrigins(),
      prisma.paymentAccount.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.package.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          trackingCode: true,
          origin: true,
          status: true,
          weightKg: true,
          volumeAmount: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
          rateUnit: true,
          rateCurrency: true,
          ratePerKg: true,
          rateExchangeToUsd: true,
          paymentStatus: true,
          client: {
            select: {
              id: true,
              name: true,
              email: true,
              profile: { select: { clientCode: true, preferentialRates: true } },
            },
          },
        },
      }),
    ]);

    if (pkgs.length === 0) {
      throw new AppError("NOT_FOUND", "No hay paquetes pendientes por pagar para enviar el aviso.");
    }

    const client = pkgs[0].client;
    if (!client.email?.trim()) {
      throw new AppError("VALIDATION", `${client.name} no tiene un correo electrónico guardado en su ficha.`);
    }

    let usdSum = new Decimal(0);
    let eurSum = new Decimal(0);
    let anyQuoted = false;

    const items = pkgs.map((p) => {
      const originCfg = origins.find((o) => o.code === p.origin);
      const quote = resolvePackageQuote(
        {
          origin: p.origin,
          weightKg: p.weightKg?.toString(),
          volumeAmount: p.volumeAmount?.toString(),
          lengthCm: p.lengthCm?.toString(),
          widthCm: p.widthCm?.toString(),
          heightCm: p.heightCm?.toString(),
          rateUnit: p.rateUnit,
          rateCurrency: p.rateCurrency,
          ratePerKg: p.ratePerKg?.toString(),
          rateExchangeToUsd: p.rateExchangeToUsd?.toString(),
        },
        origins,
        p.client.profile?.preferentialRates,
      );
      if (quote) {
        anyQuoted = true;
        if (quote.rateCurrency === "EUR") eurSum = eurSum.plus(new Decimal(quote.sourceTotal));
        else usdSum = usdSum.plus(new Decimal(quote.sourceTotal));
      }
      return {
        trackingCode: p.trackingCode,
        last4: lastFourTracking(p.trackingCode),
        originLabel: originCfg?.label ?? p.origin,
        statusLabel: getPackageStatusLabel(p.status, p.origin, origins),
        amountFormatted: quote?.formattedTotal ?? null,
      };
    });

    const totalFormatted = anyQuoted ? formatMultiCurrencyTotal(usdSum, eurSum) : null;

    const res = await sendPaymentReminderEmail({
      to: client.email,
      clientName: client.name,
      clientCode: client.profile?.clientCode ?? "—",
      businessName: settings.businessName,
      packages: items,
      totalFormatted,
      whatsappNumber: settings.whatsappNumber,
      paymentAccounts: accounts.map((a) => ({
        label: a.label,
        methodLabel: PAYMENT_METHOD_LABEL[a.method],
        currency: a.currency,
        details: (a.details && typeof a.details === "object" && !Array.isArray(a.details) ? a.details : {}) as Record<string, string>,
        instructions: a.instructions,
      })),
    });

    if (!res.sent) {
      throw new AppError("EMAIL", res.error);
    }

    await prisma.$transaction(async (tx) => {
      await audit(tx, {
        actorId: admin.id,
        action: "package.payment_reminder_sent",
        entity: "Package",
        entityId: pkgs[0].id,
        after: { clientId: client.id, to: client.email, count: pkgs.length, totalFormatted },
      });
    });

    return { to: client.email, count: pkgs.length };
  });
}
