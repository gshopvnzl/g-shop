import { headers } from "next/headers";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { generateToken, hashToken } from "@/lib/tokens";

function envAppUrl(): string {
  const configured = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && !/tu-dominio|example\.com/i.test(configured)) {
    return configured.replace(/\/$/, "");
  }
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim();
  if (vercelHost) return `https://${vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  return "https://g-shopvnzl.vercel.app";
}

export const appUrl = () => envAppUrl();

/** Detecta el dominio real desde la petición actual (evita 404 si APP_URL quedó con un placeholder o dominio viejo). */
export async function resolvePublicAppUrl(): Promise<string> {
  try {
    const h = await headers();
    const rawHost = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    if (rawHost && !/tu-dominio|example\.com/i.test(rawHost)) {
      const proto =
        (h.get("x-forwarded-proto") || "").split(",")[0].trim() ||
        (rawHost.startsWith("localhost") || rawHost.startsWith("127.") ? "http" : "https");
      return `${proto}://${rawHost}`.replace(/\/$/, "");
    }
  } catch {
    // Fuera de un contexto de request HTTP (ej. tests/scripts)
  }
  return envAppUrl();
}

/** Crea un token NUEVO (solo se guarda su hash) y lo devuelve en claro, una única vez. */
export async function createOrderAccessToken(orderId: string, days = 60) {
  const token = generateToken();
  await prisma.accessToken.create({
    data: {
      tokenHash: hashToken(token),
      purpose: "ORDER_ACCESS",
      orderId,
      expiresAt: new Date(Date.now() + days * 864e5),
    },
  });
  return token;
}

/** Token nuevo + URL pública del portal de seguimiento. */
export async function createOrderLink(orderId: string, days = 60) {
  const [base, token] = await Promise.all([resolvePublicAppUrl(), createOrderAccessToken(orderId, days)]);
  return `${base}/o/${token}`;
}

/** Valida el token y devuelve la orden con SOLO los datos que el cliente puede ver. */
export async function findOrderByToken(token: string) {
  const t = await prisma.accessToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!t || t.purpose !== "ORDER_ACCESS" || t.revokedAt || t.expiresAt < new Date() || !t.orderId) {
    throw new AppError("NOT_FOUND", "Enlace inválido o vencido.");
  }
  await prisma.accessToken.update({
    where: { id: t.id },
    data: { lastUsedAt: new Date(), useCount: { increment: 1 } },
  });

  const order = await prisma.order.findUnique({
    where: { id: t.orderId },
    select: {
      id: true, clientId: true, number: true, status: true, currency: true, version: true,
      feeType: true, feeValue: true, shippingCost: true, taxesAmount: true, commissionsAmount: true, discountAmount: true,
      subtotal: true, feeAmount: true, total: true, paidAmount: true, balanceDue: true,
      localCurrency: true, exchangeRate: true,
      carrier: true, trackingNumber: true, trackingUrl: true, estimatedDelivery: true,
      clientNotes: true, // internalNotes NUNCA se selecciona
      quoteExpiresAt: true, quoteRespondedAt: true, createdAt: true,
      client: { select: { name: true } },
      items: { orderBy: { position: "asc" }, include: { images: { orderBy: { position: "asc" } } } },
      payments: { where: { status: "CONFIRMED" }, orderBy: { paidAt: "asc" }, select: { id: true, amount: true, currency: true, method: true, paidAt: true } },
      documents: { where: { visibleToClient: true }, orderBy: { createdAt: "desc" }, select: { id: true, type: true, name: true, url: true } },
      history: { orderBy: { createdAt: "asc" }, select: { id: true, toStatus: true, createdAt: true } }, // sin notas internas
    },
  });
  if (!order) throw new AppError("NOT_FOUND", "Enlace inválido o vencido.");

  // Paquetes en bodega: los vinculados a ESTA orden; si no hay ninguno, los paquetes activos del cliente que no
  // pertenezcan a otra orden. Sin `notes` (internas) ni datos de empleados.
  const pkgSelect = {
    id: true, trackingCode: true, description: true, store: true, photoUrl: true, origin: true, status: true, shipmentType: true,
    weightKg: true, lengthCm: true, widthCm: true, heightCm: true, estimatedArrivalDate: true, receivedAt: true, deliveredDate: true,
  } satisfies Prisma.PackageSelect;

  type TokenPkgRow = Prisma.PackageGetPayload<{ select: typeof pkgSelect }> & {
    volumeAmount?: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    pieces?: { id: string; trackingCode: string; description: string | null; images: { id: string; url: string }[] }[];
  };

  const pkgSelectWithPieces = {
    ...pkgSelect,
    volumeAmount: true,
    rateUnit: true,
    rateCurrency: true,
    ratePerKg: true,
    rateExchangeToUsd: true,
    pieces: {
      orderBy: { createdAt: "asc" as const },
      select: {
        id: true,
        trackingCode: true,
        description: true,
        images: { orderBy: { position: "asc" as const }, select: { id: true, url: true } },
      },
    },
  };

  let packages: TokenPkgRow[];
  let packagesMode: "linked" | "client" = "linked";
  try {
    packages = await prisma.package.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "desc" }, select: pkgSelectWithPieces });
    if (packages.length === 0) {
      packagesMode = "client";
      packages = await prisma.package.findMany({
        where: { clientId: order.clientId, orderId: null, status: { not: "DELIVERED" } },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: pkgSelectWithPieces,
      });
    }
  } catch {
    packages = await prisma.package.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "desc" }, select: pkgSelect });
    if (packages.length === 0) {
      packagesMode = "client";
      packages = await prisma.package.findMany({
        where: { clientId: order.clientId, orderId: null, status: { not: "DELIVERED" } },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: pkgSelect,
      });
    }
  }
  return { order, packages, packagesMode, tokenId: t.id };
}
