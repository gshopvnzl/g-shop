import Decimal from "decimal.js";
import type { PackageStatus, Prisma } from "@prisma/client";
import type { DeliveryMethod, DeliveryRequestStatus, PackagePaymentStatus } from "@/lib/constants";
import type { PackagePieceItem, PackageRow } from "@/components/bodega/package-row";
import { formatClientCodeForOrigin } from "@/lib/client-code";
import { formatPackageDims } from "@/lib/package-labels";
import { formatMultiCurrencyTotal, resolvePackageQuote, unitShortLabel } from "@/lib/package-pricing";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { buildWaLink } from "@/lib/whatsapp";
import { getAllOrigins, type SerializedOrigin } from "@/services/origins.service";

export type PackageMovementItem = {
  id: string;
  fromStatus: PackageStatus | null;
  toStatus: PackageStatus;
  note: string | null;
  changedBy: string | null;
  createdAt: string;
};

export type ClientLogisticsRow = PackageRow & {
  createdAt: string;
  deliveredAt: string | null;
  movements: PackageMovementItem[];
};

export type OriginSummaryItem = {
  code: string;
  label: string;
  shortLabel: string;
  color: string;
  clientCode: string;
  unitLabel: string;
  activeCount: number;
  deliveredCount: number;
  totalCount: number;
  totalWeightKg: string;
  totalVolume: string;
  activeFormatted: string;
  lifetimeFormatted: string;
};

export type ClientLogisticsOverview = {
  rows: ClientLogisticsRow[];
  origins: SerializedOrigin[];
  stats: {
    totalPackages: number;
    activePackages: number;
    preAlertCount: number;
    inWarehouseCount: number;
    inTransitCount: number;
    readyForPickupCount: number;
    deliveredCount: number;
    activeTotalFormatted: string;
    hasActiveTotal: boolean;
    activePendingQuoteCount: number;
    deliveredTotalFormatted: string;
    lifetimeTotalFormatted: string;
    totalWeightKg: string;
    lastActivityAt: string | null;
  };
  byOrigin: OriginSummaryItem[];
};

const r2 = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);

export async function getClientLogisticsOverview(clientId: string): Promise<ClientLogisticsOverview> {
  const origins = await getAllOrigins();

  const baseSelect = {
    id: true,
    clientId: true,
    trackingCode: true,
    lotNumber: true,
    description: true,
    store: true,
    packageCount: true,
    photoUrl: true,
    photoKey: true,
    carrier: true,
    status: true,
    origin: true,
    shipmentType: true,
    weightKg: true,
    lengthCm: true,
    widthCm: true,
    heightCm: true,
    estimatedArrivalDate: true,
    receivedAt: true,
    deliveredDate: true,
    createdAt: true,
    notes: true,
    orderId: true,
    order: { select: { number: true } },
    client: { select: { name: true, phone: true, profile: { select: { clientCode: true, clientNumber: true } } } },
    history: {
      orderBy: { createdAt: "asc" as const },
      select: {
        id: true,
        fromStatus: true,
        toStatus: true,
        note: true,
        createdAt: true,
        changedBy: { select: { name: true } },
      },
    },
  } satisfies Prisma.PackageSelect;

  type PkgPayload = Prisma.PackageGetPayload<{ select: typeof baseSelect }> & {
    volumeAmount?: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    quotedUsd?: { toString(): string } | null;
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

  let pkgs: PkgPayload[];
  try {
    pkgs = await prisma.package.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        ...baseSelect,
        client: { select: { name: true, phone: true, profile: { select: { clientCode: true, clientNumber: true, preferentialRates: true } } } },
        volumeAmount: true,
        rateUnit: true,
        rateCurrency: true,
        ratePerKg: true,
        rateExchangeToUsd: true,
        quotedUsd: true,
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
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: baseSelect,
    });
  }

  let preAlertCount = 0;
  let inWarehouseCount = 0;
  let inTransitCount = 0;
  let readyForPickupCount = 0;
  let deliveredCount = 0;
  let activePendingQuoteCount = 0;

  let activeUsdDec = new Decimal(0);
  let activeEurDec = new Decimal(0);
  let deliveredUsdDec = new Decimal(0);
  let deliveredEurDec = new Decimal(0);
  let totalWeightDec = new Decimal(0);

  const originMap = new Map<
    string,
    {
      activeCount: number;
      deliveredCount: number;
      weightDec: Decimal;
      volDec: Decimal;
      activeUsdDec: Decimal;
      activeEurDec: Decimal;
      lifetimeUsdDec: Decimal;
      lifetimeEurDec: Decimal;
      clientCode: string;
    }
  >();

  const rows: ClientLogisticsRow[] = pkgs.map((p) => {
    const rawCode = p.client.profile?.clientCode ?? "—";
    const clientNumber = p.client.profile?.clientNumber ?? null;
    const displayCode = formatClientCodeForOrigin(rawCode, clientNumber, p.origin, origins);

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

    if (p.status === "PRE_ALERT") preAlertCount++;
    else if (p.status === "RECEIVED_AT_WAREHOUSE") inWarehouseCount++;
    else if (p.status === "IN_TRANSIT") inTransitCount++;
    else if (p.status === "READY_FOR_PICKUP") readyForPickupCount++;
    else if (p.status === "DELIVERED") deliveredCount++;

    const isDelivered = p.status === "DELIVERED";
    const isPreAlert = p.status === "PRE_ALERT";

    if (weightStr) {
      totalWeightDec = totalWeightDec.plus(new Decimal(weightStr));
    }

    const amountDec = quote ? new Decimal(quote.sourceTotal) : p.quotedUsd ? new Decimal(p.quotedUsd.toString()) : null;
    const isEur = quote ? quote.rateCurrency === "EUR" : p.origin.toUpperCase() === "COLOMBIA";

    if (isDelivered) {
      if (amountDec) {
        if (isEur) deliveredEurDec = deliveredEurDec.plus(amountDec);
        else deliveredUsdDec = deliveredUsdDec.plus(amountDec);
      }
    } else {
      if (amountDec) {
        if (isEur) activeEurDec = activeEurDec.plus(amountDec);
        else activeUsdDec = activeUsdDec.plus(amountDec);
      } else if (!isPreAlert) {
        activePendingQuoteCount++;
      }
    }

    const bucket = originMap.get(p.origin) ?? {
      activeCount: 0,
      deliveredCount: 0,
      weightDec: new Decimal(0),
      volDec: new Decimal(0),
      activeUsdDec: new Decimal(0),
      activeEurDec: new Decimal(0),
      lifetimeUsdDec: new Decimal(0),
      lifetimeEurDec: new Decimal(0),
      clientCode: displayCode,
    };
    if (isDelivered) bucket.deliveredCount++;
    else bucket.activeCount++;
    if (weightStr) bucket.weightDec = bucket.weightDec.plus(new Decimal(weightStr));
    if (quote && quote.rateUnit !== "KG") {
      bucket.volDec = bucket.volDec.plus(new Decimal(quote.quantity));
    }
    if (amountDec) {
      if (isEur) {
        bucket.lifetimeEurDec = bucket.lifetimeEurDec.plus(amountDec);
        if (!isDelivered) bucket.activeEurDec = bucket.activeEurDec.plus(amountDec);
      } else {
        bucket.lifetimeUsdDec = bucket.lifetimeUsdDec.plus(amountDec);
        if (!isDelivered) bucket.activeUsdDec = bucket.activeUsdDec.plus(amountDec);
      }
    }
    originMap.set(p.origin, bucket);

    const pieces: PackagePieceItem[] = (p.pieces ?? []).map((pc) => ({
      id: pc.id,
      trackingCode: pc.trackingCode,
      description: pc.description,
      images: pc.images,
    }));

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
      createdAt: formatDate(p.createdAt),
      deliveredAt: p.deliveredDate ? formatDate(p.deliveredDate) : null,
      notes: p.notes,
      orderId: p.orderId,
      orderNumber: p.order?.number ?? null,
      notifyUrl: p.client.phone
        ? buildWaLink(
            p.client.phone,
            `Hola ${p.client.name.split(" ")[0]}, tu paquete ${p.trackingCode} ya está en Venezuela y listo para retirar. ¡Te esperamos!`,
          )
        : null,
      movements: p.history.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        note: h.note,
        changedBy: h.changedBy?.name ?? null,
        createdAt: formatDate(h.createdAt, true),
      })),
    };
  });

  const byOrigin: OriginSummaryItem[] = [];
  for (const [originCode, b] of originMap.entries()) {
    const cfg = origins.find((o) => o.code === originCode);
    const defaultIsEur = (cfg?.rateCurrency ?? (originCode === "COLOMBIA" ? "EUR" : "USD")) === "EUR";
    const activeFormatted =
      b.activeUsdDec.eq(0) && b.activeEurDec.eq(0)
        ? defaultIsEur
          ? "€0.00"
          : "$0.00"
        : formatMultiCurrencyTotal(b.activeUsdDec, b.activeEurDec);
    const lifetimeFormatted =
      b.lifetimeUsdDec.eq(0) && b.lifetimeEurDec.eq(0)
        ? defaultIsEur
          ? "€0.00"
          : "$0.00"
        : formatMultiCurrencyTotal(b.lifetimeUsdDec, b.lifetimeEurDec);
    byOrigin.push({
      code: originCode,
      label: cfg?.label ?? originCode,
      shortLabel: cfg?.shortLabel ?? originCode,
      color: cfg?.color ?? "slate",
      clientCode: b.clientCode,
      unitLabel: unitShortLabel(cfg?.rateUnit),
      activeCount: b.activeCount,
      deliveredCount: b.deliveredCount,
      totalCount: b.activeCount + b.deliveredCount,
      totalWeightKg: b.weightDec.toDecimalPlaces(2).toString(),
      totalVolume: b.volDec.toDecimalPlaces(3).toString(),
      activeFormatted,
      lifetimeFormatted,
    });
  }

  const totalPackages = pkgs.length;
  const activePackages = totalPackages - deliveredCount;
  const lifetimeUsdDec = activeUsdDec.plus(deliveredUsdDec);
  const lifetimeEurDec = activeEurDec.plus(deliveredEurDec);
  const hasActiveTotal = activeUsdDec.gt(0) || activeEurDec.gt(0);

  return {
    rows,
    origins,
    stats: {
      totalPackages,
      activePackages,
      preAlertCount,
      inWarehouseCount,
      inTransitCount,
      readyForPickupCount,
      deliveredCount,
      activeTotalFormatted: formatMultiCurrencyTotal(activeUsdDec, activeEurDec),
      hasActiveTotal,
      activePendingQuoteCount,
      deliveredTotalFormatted: formatMultiCurrencyTotal(deliveredUsdDec, deliveredEurDec),
      lifetimeTotalFormatted: formatMultiCurrencyTotal(lifetimeUsdDec, lifetimeEurDec),
      totalWeightKg: totalWeightDec.toDecimalPlaces(2).toString(),
      lastActivityAt: pkgs[0]?.createdAt ? formatDate(pkgs[0].createdAt) : null,
    },
    byOrigin,
  };
}
