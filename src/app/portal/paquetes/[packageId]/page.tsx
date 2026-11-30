import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { PackageCard } from "@/components/portal/package-card";
import { formatPackageDims, getPackageStatusLabel } from "@/lib/package-labels";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Mi paquete" };

export default async function PortalPackagePage(props: { params: Promise<{ packageId: string }> }) {
  const me = await requireRolePage(CLIENT_ROLES);
  const { packageId } = await props.params;

  // Anti-IDOR: el paquete debe pertenecer al cliente de la sesión, si no → 404
  const p = await prisma.package.findFirst({
    where: { id: packageId, clientId: me.id },
    select: {
      id: true, trackingCode: true, carrier: true, description: true, store: true, packageCount: true, photoUrl: true, lotNumber: true, origin: true, status: true, shipmentType: true,
      order: { select: { id: true, number: true } },
      weightKg: true, lengthCm: true, widthCm: true, heightCm: true, estimatedArrivalDate: true, deliveredDate: true, receivedAt: true,
      history: { orderBy: { createdAt: "asc" }, select: { id: true, toStatus: true, createdAt: true } }, // sin notas ni empleado
    },
  });
  if (!p) notFound();

  return (
    <>
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Mis paquetes</Link>
      <ul>
        <PackageCard
          pkg={{
            id: p.id, trackingCode: p.trackingCode, description: p.description, store: p.store, packageCount: p.packageCount, photoUrl: p.photoUrl, lotNumber: p.lotNumber,
            origin: p.origin, order: p.order, status: p.status, shipmentType: p.shipmentType,
            weightKg: p.weightKg?.toString() ?? null,
            dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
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
