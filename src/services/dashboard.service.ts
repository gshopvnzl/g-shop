import { prisma } from "@/lib/prisma";
import { STATUS_ORDER, type DeliveryMethod } from "@/lib/constants";
import { formatPackageDims } from "@/lib/package-labels";
import { resolvePackageQuote } from "@/lib/package-pricing";
import { getAllOrigins } from "@/services/origins.service";

const ACTIVE = ["QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT"] as const;
const WITH_BALANCE = ["APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"] as const;

export type MoneyByCurrency = { currency: string; amount: string }[];

export async function getDashboardData() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [activeCount, byStatus, billed, monthPayments, pending, recent, toVerify, quotesResponded, preAlertsCount, recentPreAlerts, allOrigins] = await Promise.all([
    prisma.order.count({ where: { status: { in: [...ACTIVE] } } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.order.groupBy({
      by: ["currency"],
      where: { approvedAt: { gte: monthStart }, status: { not: "CANCELLED" } },
      _sum: { total: true },
    }),
    prisma.payment.findMany({
      where: { status: "CONFIRMED", paidAt: { gte: monthStart } },
      select: { amountInOrderCurrency: true, order: { select: { currency: true } } },
    }),
    prisma.order.groupBy({
      by: ["currency"],
      where: { status: { in: [...WITH_BALANCE] } },
      _sum: { balanceDue: true },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, number: true, status: true, total: true, currency: true, client: { select: { name: true } } },
    }),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: "QUOTED", quoteRespondedAt: { not: null } } }),
    prisma.package.count({ where: { status: "PRE_ALERT" } }),
    prisma.package.findMany({
      where: { status: "PRE_ALERT" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        trackingCode: true,
        store: true,
        packageCount: true,
        weightKg: true,
        lengthCm: true,
        widthCm: true,
        heightCm: true,
        origin: true,
        shipmentType: true,
        createdAt: true,
        client: { select: { id: true, name: true, profile: { select: { clientCode: true } } } },
      },
    }),
    getAllOrigins(),
  ]);

  // Pagos de paquetes enviados desde el Portal pendientes por confirmar (fallback seguro si aún no corre v15)
  let packageProofsCount = 0;
  let recentPackageProofs: {
    id: string;
    trackingCode: string;
    origin: string;
    paymentProofUrl: string | null;
    paymentProofNote: string | null;
    paymentSubmittedAt: Date | null;
    amountFormatted: string | null;
    clientId: string;
    clientName: string;
    clientCode: string;
  }[] = [];

  try {
    const [proofCount, proofRows] = await Promise.all([
      prisma.package.count({ where: { paymentStatus: "PROOF_SENT" } }),
      prisma.package.findMany({
        where: { paymentStatus: "PROOF_SENT" },
        orderBy: [{ paymentSubmittedAt: "desc" }, { updatedAt: "desc" }],
        take: 8,
        select: {
          id: true,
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
          paymentProofUrl: true,
          paymentProofNote: true,
          paymentSubmittedAt: true,
          client: { select: { id: true, name: true, profile: { select: { clientCode: true, preferentialRates: true } } } },
        },
      }),
    ]);
    packageProofsCount = proofCount;
    recentPackageProofs = proofRows.map((p) => {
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
        allOrigins,
        p.client.profile?.preferentialRates,
      );
      return {
        id: p.id,
        trackingCode: p.trackingCode,
        origin: p.origin,
        paymentProofUrl: p.paymentProofUrl,
        paymentProofNote: p.paymentProofNote,
        paymentSubmittedAt: p.paymentSubmittedAt,
        amountFormatted: quote?.formattedTotal ?? null,
        clientId: p.client.id,
        clientName: p.client.name,
        clientCode: p.client.profile?.clientCode ?? "—",
      };
    });
  } catch {
    packageProofsCount = 0;
    recentPackageProofs = [];
  }

  // Solicitudes de retiro / delivery / envío nacional pendientes por coordinar (fallback seguro antes de v16)
  let deliveryRequestsCount = 0;
  let recentDeliveryRequests: {
    id: string;
    trackingCode: string;
    origin: string;
    deliveryMethod: DeliveryMethod;
    deliveryAgency: string | null;
    deliveryAddress: string | null;
    deliveryNotes: string | null;
    deliveryRequestedAt: Date | null;
    clientId: string;
    clientName: string;
    clientCode: string;
  }[] = [];

  try {
    const [delCount, delRows] = await Promise.all([
      prisma.package.count({ where: { deliveryStatus: "REQUESTED" } }),
      prisma.package.findMany({
        where: { deliveryStatus: "REQUESTED", deliveryMethod: { not: null } },
        orderBy: [{ deliveryRequestedAt: "desc" }, { updatedAt: "desc" }],
        take: 8,
        select: {
          id: true,
          trackingCode: true,
          origin: true,
          deliveryMethod: true,
          deliveryAgency: true,
          deliveryAddress: true,
          deliveryNotes: true,
          deliveryRequestedAt: true,
          client: { select: { id: true, name: true, profile: { select: { clientCode: true } } } },
        },
      }),
    ]);
    deliveryRequestsCount = delCount;
    recentDeliveryRequests = delRows
      .filter((r) => r.deliveryMethod === "PICKUP" || r.deliveryMethod === "DELIVERY" || r.deliveryMethod === "NATIONAL_SHIPPING")
      .map((r) => ({
        id: r.id,
        trackingCode: r.trackingCode,
        origin: r.origin,
        deliveryMethod: r.deliveryMethod as DeliveryMethod,
        deliveryAgency: r.deliveryAgency,
        deliveryAddress: r.deliveryAddress,
        deliveryNotes: r.deliveryNotes,
        deliveryRequestedAt: r.deliveryRequestedAt,
        clientId: r.client.id,
        clientName: r.client.name,
        clientCode: r.client.profile?.clientCode ?? "—",
      }));
  } catch {
    deliveryRequestsCount = 0;
    recentDeliveryRequests = [];
  }

  const collectedMap = new Map<string, number>();
  for (const p of monthPayments) {
    const c = p.order.currency;
    collectedMap.set(c, (collectedMap.get(c) ?? 0) + Number(p.amountInOrderCurrency.toString()));
  }

  const statusCounts = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<string, number>;
  for (const row of byStatus) statusCounts[row.status] = row._count._all;

  return {
    activeCount,
    statusCounts,
    billed: billed.map((r) => ({ currency: r.currency, amount: (r._sum.total ?? 0).toString() })) as MoneyByCurrency,
    collected: [...collectedMap].map(([currency, amount]) => ({ currency, amount: amount.toFixed(2) })) as MoneyByCurrency,
    pending: pending
      .map((r) => ({ currency: r.currency, amount: (r._sum.balanceDue ?? 0).toString() }))
      .filter((r) => Number(r.amount) > 0) as MoneyByCurrency,
    recent: recent.map((o) => ({
      id: o.id, number: o.number, status: o.status, currency: o.currency,
      total: o.total.toString(), clientName: o.client.name,
    })),
    toVerify,
    packageProofsCount,
    recentPackageProofs,
    deliveryRequestsCount,
    recentDeliveryRequests,
    quotesResponded,
    preAlertsCount,
    recentPreAlerts: recentPreAlerts.map((p) => ({
      id: p.id,
      trackingCode: p.trackingCode,
      store: p.store,
      packageCount: p.packageCount,
      weightKg: p.weightKg?.toString() ?? null,
      dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
      origin: p.origin,
      shipmentType: p.shipmentType,
      createdAt: p.createdAt,
      clientId: p.client.id,
      clientName: p.client.name,
      clientCode: p.client.profile?.clientCode ?? "—",
    })),
  };
}
