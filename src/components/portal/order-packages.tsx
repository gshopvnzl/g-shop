import Link from "next/link";
import type { PackageStatus, ShipmentType } from "@prisma/client";
import type { PackageOrigin } from "@/lib/constants";
import { Boxes } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { PackageProgress } from "@/components/portal/package-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SHIPMENT_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export type OrderPackage = {
  id: string;
  trackingCode: string;
  description: string | null;
  store: string | null;
  origin: PackageOrigin;
  status: PackageStatus;
  shipmentType: ShipmentType;
  weightKg: string | null;
  dims: string | null;
  estimatedArrivalDate: Date | null;
  deliveredDate: Date | null;
};

/** «Paquetes asociados en bodega»: lo que pasa con esta orden en el almacén, con su barra de progreso por paquete. */
export function OrderPackages({ packages, mode }: { packages: OrderPackage[]; mode: "linked" | "client" }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Boxes className="h-5 w-5" /> {mode === "linked" ? "Paquetes asociados en bodega" : "Tus paquetes activos en bodega"}</CardTitle>
        {mode === "client" && packages.length > 0 ? <p className="text-sm text-muted-foreground">Todavía no hay paquetes vinculados a esta orden; estos son tus paquetes activos.</p> : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {packages.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Cuando tu pedido llegue a nuestro almacén lo verás aquí, con su peso, medidas y estado.</p>
        ) : (
          <ul className="space-y-4">
            {packages.map((p) => (
              <li key={p.id} className="space-y-4 rounded-xl border bg-background p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-medium">{p.description ?? p.trackingCode}</p>
                    <p className="font-mono text-xs text-muted-foreground">Guía {p.trackingCode}{p.store ? ` · ${p.store}` : ""}</p>
                    <OriginBadge origin={p.origin} />
                  </div>
                  <PackageStatusBadge status={p.status} origin={p.origin} />
                </div>
                <PackageProgress status={p.status} origin={p.origin} />
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-muted-foreground">Peso</dt><dd className="font-medium">{p.weightKg ? `${p.weightKg} kg` : "Por pesar"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Dimensiones</dt><dd className="font-medium">{p.dims ? `${p.dims} cm` : "Por medir"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Tipo de envío</dt><dd className="font-medium">{SHIPMENT_LABEL[p.shipmentType]}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">{p.status === "DELIVERED" ? "Entregado el" : "Llegada estimada"}</dt><dd className="font-medium">{formatDate(p.status === "DELIVERED" ? p.deliveredDate : p.estimatedArrivalDate)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
        <Link href="/portal" className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90">
          Ir a mi portal completo
        </Link>
      </CardContent>
    </Card>
  );
}
