import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PackageForm } from "@/components/bodega/package-form";
import { PackageTable } from "@/components/bodega/package-table";
import { listPackageRows } from "@/services/package-list.service";
import { getSettings } from "@/services/settings.service";
import { getActiveOrigins } from "@/services/origins.service";

export const metadata = { title: "Bodega · Cliente" };

export default async function WarehouseClientPage(props: { params: Promise<{ clientId: string }> }) {
  const user = await requireRolePage(WAREHOUSE_ROLES);
  const { clientId } = await props.params;

  // Ficha reducida: SIN órdenes, pagos, notas internas ni preferencias.
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: "CLIENT", deletedAt: null, isActive: true },
    select: {
      id: true, name: true, phone: true,
      profile: { select: { clientCode: true, nationalId: true, addressLine1: true, addressLine2: true, city: true, state: true, deliveryNotes: true } },
    },
  });
  if (!client) notFound();

  let staffOrigin: string | null = null;
  try {
    const meDb = await prisma.user.findUnique({ where: { id: user.id }, select: { warehouseOrigin: true } });
    staffOrigin = meDb?.warehouseOrigin ?? null;
  } catch {
    staffOrigin = null;
  }

  const [rows, settings, origins] = await Promise.all([
    listPackageRows({ clientId: client.id, take: 30 }),
    getSettings(),
    getActiveOrigins(),
  ]);
  const effectiveDefaultOrigin =
    staffOrigin && origins.some((o) => o.code === staffOrigin) ? staffOrigin : settings.defaultPackageOrigin;
  const p = client.profile;

  return (
    <div className="space-y-6">
      <Link href="/bodega" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Volver a la búsqueda</Link>

      <Card data-tour="wh-client">
        <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="space-y-1">
            <p className="flex items-center gap-2">
              <span className="rounded bg-primary px-2 py-0.5 font-mono text-sm text-primary-foreground">{p?.clientCode ?? "—"}</span>
              <span className="font-display text-2xl font-semibold">{client.name}</span>
            </p>
            <p className="text-sm text-muted-foreground">Cédula: {p?.nationalId ?? "—"} · Tel: {client.phone ?? "—"}</p>
            <p className="text-sm text-muted-foreground">
              {[p?.addressLine1, p?.addressLine2, p?.city, p?.state].filter(Boolean).join(", ") || "Sin dirección registrada"}
            </p>
            {p?.deliveryNotes ? <p className="text-sm italic text-muted-foreground">{p.deliveryNotes}</p> : null}
          </div>
        </CardContent>
      </Card>

      <Card data-tour="wh-form">
        <CardHeader><CardTitle>Registrar paquete recibido</CardTitle></CardHeader>
        <CardContent><PackageForm clientId={client.id} defaultOrigin={effectiveDefaultOrigin} origins={origins} /></CardContent>
      </Card>

      <section data-tour="wh-table" className="space-y-3">
        <h2 className="text-lg font-semibold">Paquetes de este cliente</h2>
        <PackageTable rows={rows} role={user.role} origins={origins} />
      </section>
    </div>
  );
}
