import type { Prisma, PackageStatus, ShipmentType } from "@prisma/client";
import type { DeliveryMethod, DeliveryRequestStatus, PackageOrigin, PackagePaymentStatus } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { formatClientCodeForOrigin } from "@/lib/client-code";
import { buildWaLink } from "@/lib/whatsapp";
import { PACKAGE_STATUSES } from "@/lib/package-flow";
import { formatPackageDims } from "@/lib/package-labels";
import { resolvePackageQuote } from "@/lib/package-pricing";
import { formatDate } from "@/lib/utils";
import { getAllOrigins } from "@/services/origins.service";
import type { PackagePieceItem, PackageRow } from "@/components/bodega/package-row";

export const parseStatus = (s?: string) => (PACKAGE_STATUSES.includes(s as PackageStatus) ? (s as PackageStatus) : undefined);
export const parseShipment = (s?: string) => (["AIR", "SEA", "EXPRESS"].includes(s ?? "") ? (s as ShipmentType) : undefined);
export const parseOrigin = (s?: string): PackageOrigin | undefined => {
  const code = s?.trim().toUpperCase();
  return code && /^[A-Z0-9_]{2,24}$/.test(code) ? code : undefined;
};

export const parsePaymentStatus = (s?: string): PackagePaymentStatus | undefined =>
  s === "UNPAID" || s === "PROOF_SENT" || s === "PAID" ? s : undefined;

export type DeliveryFilter = DeliveryMethod | "REQUESTED";
export const parseDeliveryFilter = (s?: string): DeliveryFilter | undefined =>
  s === "PICKUP" || s === "DELIVERY" || s === "NATIONAL_SHIPPING" || s === "REQUESTED" ? s : undefined;

export type PackageListOpts = {
  status?: PackageStatus;
  shipmentType?: ShipmentType;
  origin?: PackageOrigin;
  lot?: string;
  paymentStatus?: PackagePaymentStatus;
  delivery?: DeliveryFilter;
  q?: string;
  clientId?: string;
  take?: number;
  skip?: number;
};

function buildPackageWhere(opts: PackageListOpts, includeExtended = true): Prisma.PackageWhereInput {
  const q = opts.q?.trim();
  const lot = opts.lot?.trim();
  const parsedOrderNum = q && /^#?\d+$/.test(q) ? Number(q.replace("#", "")) : NaN;
  const orderNumberQuery =
    Number.isInteger(parsedOrderNum) && parsedOrderNum > 0 && parsedOrderNum <= 2_147_483_647 ? parsedOrderNum : null;
  const clientNumMatch = q?.match(/(?:^|[\s-])(\d{3,6})$/);
  const clientNumberQuery = clientNumMatch ? Number(clientNumMatch[1]) : null;

  return {
    ...(opts.status ? { status: opts.status } : {}),
    ...(opts.shipmentType ? { shipmentType: opts.shipmentType } : {}),
    ...(opts.origin ? { origin: opts.origin } : {}),
    ...(lot ? { lotNumber: { equals: lot, mode: "insensitive" } } : {}),
    ...(includeExtended && opts.paymentStatus ? { paymentStatus: opts.paymentStatus } : {}),
    ...(includeExtended && opts.delivery === "REQUESTED"
      ? { deliveryStatus: "REQUESTED" }
      : includeExtended && opts.delivery
        ? { deliveryMethod: opts.delivery }
        : {}),
    ...(opts.clientId ? { clientId: opts.clientId } : {}),
    ...(q
      ? {
          OR: [
            { trackingCode: { contains: q.toUpperCase() } },
            ...(includeExtended ? [{ pieces: { some: { trackingCode: { contains: q.toUpperCase() } } } }] : []),
            { lotNumber: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { store: { contains: q, mode: "insensitive" } },
            { client: { name: { contains: q, mode: "insensitive" } } },
            { client: { profile: { clientCode: { contains: q, mode: "insensitive" } } } },
            ...(clientNumberQuery !== null ? [{ client: { profile: { clientNumber: clientNumberQuery } } }] : []),
            ...(orderNumberQuery !== null ? [{ order: { number: orderNumberQuery } }] : []),
          ],
        }
      : {}),
  };
}

/** Filas ya serializadas (strings) para la tabla de bodega/admin. */
export async function listPackageRows(opts: PackageListOpts): Promise<PackageRow[]> {
  const origins = await getAllOrigins();

  const baseSelect = {
    id: true, clientId: true, trackingCode: true, lotNumber: true, description: true, store: true, packageCount: true, photoUrl: true, photoKey: true, carrier: true,
    status: true, origin: true, shipmentType: true,
    weightKg: true, lengthCm: true, widthCm: true, heightCm: true, estimatedArrivalDate: true, receivedAt: true, notes: true,
    orderId: true, order: { select: { number: true } },
    client: { select: { name: true, phone: true, profile: { select: { clientCode: true, clientNumber: true } } } },
  } satisfies Prisma.PackageSelect;

  type BasePkg = Prisma.PackageGetPayload<{ select: typeof baseSelect }> & {
    volumeAmount?: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    paymentStatus?: string;
    paymentProofUrl?: string | null;
    paymentProofNote?: string | null;
    paidAt?: Date | null;
    deliveryMethod?: string | null;
    deliveryStatus?: string | null;
    deliveryAgency?: string | null;
    deliveryAddress?: string | null;
    deliveryNotes?: string | null;
    deliveryRequestedAt?: Date | null;
    client: { name: string; phone: string | null; profile: { clientCode: string; clientNumber: number; preferentialRates?: unknown } | null };
    pieces?: { id: string; trackingCode: string; description: string | null; images: { id: string; url: string; fileKey: string }[] }[];
  };

  let pkgs: BasePkg[];
  try {
    pkgs = await prisma.package.findMany({
      where: buildPackageWhere(opts, true),
      orderBy: { createdAt: "desc" },
      take: opts.take ?? 50,
      skip: opts.skip,
      select: {
        ...baseSelect,
        client: { select: { name: true, phone: true, profile: { select: { clientCode: true, clientNumber: true, preferentialRates: true } } } },
        volumeAmount: true,
        rateUnit: true,
        rateCurrency: true,
        ratePerKg: true,
        rateExchangeToUsd: true,
        paymentStatus: true,
        paymentProofUrl: true,
        paymentProofNote: true,
        paidAt: true,
        deliveryMethod: true,
        deliveryStatus: true,
        deliveryAgency: true,
        deliveryAddress: true,
        deliveryNotes: true,
        deliveryRequestedAt: true,
        pieces: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            trackingCode: true,
            description: true,
            images: { orderBy: { position: "asc" }, select: { id: true, url: true, fileKey: true } },
          },
        },
      },
    });
  } catch {
    pkgs = await prisma.package.findMany({
      where: buildPackageWhere(opts, false),
      orderBy: { createdAt: "desc" },
      take: opts.take ?? 50,
      skip: opts.skip,
      select: baseSelect,
    });
  }

  return pkgs.map((p) => {
    const rawCode = p.client.profile?.clientCode ?? "—";
    const clientNumber = p.client.profile?.clientNumber ?? null;
    const displayCode = formatClientCodeForOrigin(rawCode, clientNumber, p.origin, origins);
    const pieces: PackagePieceItem[] = (p.pieces ?? []).map((pc) => ({
      id: pc.id,
      trackingCode: pc.trackingCode,
      description: pc.description,
      images: pc.images,
    }));

    const weightStr = p.weightKg?.toString() ?? null;
    const volumeStr = p.volumeAmount?.toString() ?? null;
    const lenStr = p.lengthCm?.toString() ?? null;
    const widStr = p.widthCm?.toString() ?? null;
    const heiStr = p.heightCm?.toString() ?? null;
    const ratePerKgStr = p.ratePerKg?.toString() ?? null;
    const rateExStr = p.rateExchangeToUsd?.toString() ?? null;
    const quote = resolvePackageQuote(
      {
        origin: p.origin,
        weightKg: weightStr,
        volumeAmount: volumeStr,
        lengthCm: lenStr,
        widthCm: widStr,
        heightCm: heiStr,
        rateUnit: p.rateUnit,
        rateCurrency: p.rateCurrency,
        ratePerKg: ratePerKgStr,
        rateExchangeToUsd: rateExStr,
      },
      origins,
      p.client.profile?.preferentialRates,
    );

    return {
      id: p.id,
      clientId: p.clientId,
      trackingCode: p.trackingCode,
      lotNumber: p.lotNumber,
      description: p.description,
      store: p.store,
      packageCount: p.packageCount,
      photoUrl: p.photoUrl,
      photoKey: p.photoKey,
      pieces,
      carrier: p.carrier,
      clientCode: displayCode,
      clientNumber,
      clientName: p.client.name,
      status: p.status,
      origin: p.origin,
      shipmentType: p.shipmentType,
      weightKg: weightStr,
      volumeAmount: volumeStr,
      lengthCm: lenStr,
      widthCm: widStr,
      heightCm: heiStr,
      dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
      rateUnit: p.rateUnit ?? null,
      rateCurrency: p.rateCurrency ?? null,
      ratePerKg: ratePerKgStr,
      rateExchangeToUsd: rateExStr,
      quote,
      paymentStatus: (p.paymentStatus === "PAID" || p.paymentStatus === "PROOF_SENT" ? p.paymentStatus : "UNPAID") as PackagePaymentStatus,
      paymentProofUrl: p.paymentProofUrl ?? null,
      paymentProofNote: p.paymentProofNote ?? null,
      paidAt: p.paidAt ? formatDate(p.paidAt) : null,
      deliveryMethod:
        p.deliveryMethod === "PICKUP" || p.deliveryMethod === "DELIVERY" || p.deliveryMethod === "NATIONAL_SHIPPING"
          ? (p.deliveryMethod as DeliveryMethod)
          : null,
      deliveryStatus:
        p.deliveryStatus === "REQUESTED" || p.deliveryStatus === "CONFIRMED" || p.deliveryStatus === "COMPLETED"
          ? (p.deliveryStatus as DeliveryRequestStatus)
          : null,
      deliveryAgency: p.deliveryAgency ?? null,
      deliveryAddress: p.deliveryAddress ?? null,
      deliveryNotes: p.deliveryNotes ?? null,
      deliveryRequestedAt: p.deliveryRequestedAt ? formatDate(p.deliveryRequestedAt, true) : null,
      estimatedArrival: p.estimatedArrivalDate ? formatDate(p.estimatedArrivalDate) : null,
      estimatedArrivalISO: p.estimatedArrivalDate ? p.estimatedArrivalDate.toISOString().slice(0, 10) : "",
      receivedAt: p.receivedAt ? formatDate(p.receivedAt) : null,
      notes: p.notes,
      orderId: p.orderId,
      orderNumber: p.order?.number ?? null,
      notifyUrl: p.client.phone
        ? buildWaLink(
            p.client.phone,
            `Hola ${p.client.name.split(" ")[0]}, tu paquete ${p.trackingCode} ya está en Venezuela y listo para retirar. ¡Te esperamos!`,
          )
        : null,
    };
  });
}

/** Versión paginada: devuelve filas de la página actual + total real para controles de paginación. */
export async function listPackageRowsPage(opts: Omit<PackageListOpts, "take" | "skip"> & { page: number; pageSize?: number }) {
  const pageSize = opts.pageSize ?? 50;
  const countPromise = prisma.package
    .count({ where: buildPackageWhere(opts, true) })
    .catch(() => prisma.package.count({ where: buildPackageWhere(opts, false) }));
  const [rows, total] = await Promise.all([
    listPackageRows({ ...opts, take: pageSize, skip: (opts.page - 1) * pageSize }),
    countPromise,
  ]);
  return { rows, total };
}

/** Lista los lotes activos (con paquetes no entregados) para filtrar o mover un lote completo en 1 clic. */
export async function listActiveLots(): Promise<{ lotNumber: string; count: number }[]> {
  const grouped = await prisma.package.groupBy({
    by: ["lotNumber"],
    where: { lotNumber: { not: null }, status: { not: "DELIVERED" } },
    _count: { _all: true },
    orderBy: { lotNumber: "asc" },
  });
  return grouped
    .filter((g): g is typeof g & { lotNumber: string } => Boolean(g.lotNumber && g.lotNumber.trim()))
    .map((g) => ({ lotNumber: g.lotNumber.trim(), count: g._count._all }));
}
