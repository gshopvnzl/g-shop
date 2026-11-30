import { prisma } from "@/lib/prisma";
import { STATUS_ORDER } from "@/lib/constants";
import { formatPackageDims } from "@/lib/package-labels";

const ACTIVE = ["QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT"] as const;
const WITH_BALANCE = ["APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"] as const;

export type MoneyByCurrency = { currency: string; amount: string }[];

export async function getDashboardData() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [activeCount, byStatus, billed, monthPayments, pending, recent, toVerify, quotesResponded, preAlertsCount, recentPreAlerts] = await Promise.all([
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
  ]);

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
