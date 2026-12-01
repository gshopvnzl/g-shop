import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { PackageCard } from "@/components/portal/package-card";
import type { PackagePaymentStatus } from "@/lib/constants";
import { formatPackageDims, getPackageStatusLabel } from "@/lib/package-labels";
import { resolvePackageQuote } from "@/lib/package-pricing";
import { getAllOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Mi paquete" };

export default async function PortalPackagePage(props: { params: Promise<{ packageId: string }> }) {
  const me = await requireRolePage(CLIENT_ROLES);
  const { packageId } = await props.params;

  const [settings, allOrigins, meProfile] = await Promise.all([
    getSettings(),
    getAllOrigins(),
    prisma.clientProfile
      .findUnique({ where: { userId: me.id }, select: { clientCode: true, preferentialRates: true } })
      .catch(() =>
        prisma.clientProfile.findUnique({ where: { userId: me.id }, select: { clientCode: true } }).then((r) =>
          r ? { ...r, preferentialRates: null } : null,
        ),
      ),
  ]);

  const baseSelect = {
    id: true, trackingCode: true, carrier: true, description: true, store: true, packageCount: true, photoUrl: true, lotNumber: true, origin: true, status: true, shipmentType: true,
    order: { select: { id: true, number: true } },
    weightKg: true, lengthCm: true, widthCm: true, heightCm: true, estimatedArrivalDate: true, deliveredDate: true, receivedAt: true,
    history: { orderBy: { createdAt: "asc" }, select: { id: true, toStatus: true, createdAt: true } }, // sin notas ni empleado
  } satisfies Prisma.PackageSelect;

  type DetailRow = Prisma.PackageGetPayload<{ select: typeof baseSelect }> & {
    volumeAmount?: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    paymentStatus?: string | null;
    pieces?: { id: string; trackingCode: string; description: string | null; images: { id: string; url: string }[] }[];
  };

  // Anti-IDOR: el paquete debe pertenecer al cliente de la sesión, si no → 404
  let p: DetailRow | null = null;
  try {
    p = await prisma.package.findFirst({
      where: { id: packageId, clientId: me.id },
      select: {
        ...baseSelect,
        volumeAmount: true,
        rateUnit: true,
        rateCurrency: true,
        ratePerKg: true,
        rateExchangeToUsd: true,
        paymentStatus: true,
        pieces: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            trackingCode: true,
            description: true,
            images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
          },
        },
      },
    });
  } catch {
    p = await prisma.package.findFirst({
      where: { id: packageId, clientId: me.id },
      select: baseSelect,
    });
  }
  if (!p) notFound();

  const paymentStatus: PackagePaymentStatus =
    p.paymentStatus === "PAID" || p.paymentStatus === "PROOF_SENT" ? p.paymentStatus : "UNPAID";

  const weightStr = p.weightKg?.toString() ?? null;
  const quote = resolvePackageQuote(
    {
      origin: p.origin,
      weightKg: weightStr,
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
    meProfile?.preferentialRates,
  );

  return (
    <>
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Mis paquetes</Link>
      <ul>
        <PackageCard
          clientCode={meProfile?.clientCode ?? "—"}
          whatsappNumber={settings.whatsappNumber}
          pkg={{
            id: p.id, trackingCode: p.trackingCode, description: p.description, store: p.store, packageCount: p.packageCount, photoUrl: p.photoUrl, pieces: p.pieces ?? [], lotNumber: p.lotNumber,
            origin: p.origin, order: p.order, status: p.status, shipmentType: p.shipmentType,
            weightKg: weightStr,
            dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
            quote,
            paymentStatus,
            estimatedArrivalDate: p.estimatedArrivalDate, deliveredDate: p.deliveredDate, receivedAt: p.receivedAt,
          }}
        />
      </ul>
      {p.carrier ? <p className="text-sm text-muted-foreground">Courier: <strong className="text-foreground">{p.carrier}</strong></p> : null}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-3 font-display text-lg font-semibold">Movimientos</h2>
        <ol className="space-y-2 border-l pl-4 text-sm">
          {p.history.map((h) => (
            <li key={h.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
              <strong>{getPackageStatusLabel(h.toStatus, p.origin)}</strong> <span className="text-muted-foreground">· {formatDate(h.createdAt, true)}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
