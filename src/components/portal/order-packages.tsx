import Link from "next/link";
import type { PackageStatus, ShipmentType } from "@prisma/client";
import type { PackageOrigin } from "@/lib/constants";
import { Boxes } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { PackageProgress } from "@/components/portal/package-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SHIPMENT_LABEL } from "@/lib/constants";
import { lastFourTracking } from "@/lib/package-labels";
import { formatDate } from "@/lib/utils";

export type OrderPackage = {
  id: string;
  trackingCode: string;
  description: string | null;
  store: string | null;
  photoUrl?: string | null;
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
            {packages.map((p) => {
              const last4 = lastFourTracking(p.trackingCode);
              return (
                <li key={p.id} className="space-y-4 rounded-xl border bg-background p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      {p.photoUrl ? (
                        <a
                          href={p.photoUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver foto del paquete en grande"
                          className="group relative shrink-0 overflow-hidden rounded-xl border bg-card shadow-sm"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.photoUrl} alt={`Foto del paquete ${last4}`} className="h-20 w-20 object-cover transition-transform group-hover:scale-105" />
                          <span className="absolute bottom-1 right-1 rounded bg-primary/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                            …{last4}
                          </span>
                        </a>
                      ) : null}
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{p.description ?? p.trackingCode}</p>
                          <span className="inline-flex items-center rounded-md bg-primary px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-primary-foreground">
                            Últ. 4: {last4}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground">Guía {p.trackingCode}{p.store ? ` · ${p.store}` : ""}</p>
                        <OriginBadge origin={p.origin} />
                      </div>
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
              );
            })}
          </ul>
        )}
        <Link href="/portal" className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90">
          Ir a mi portal completo
        </Link>
      </CardContent>
    </Card>
  );
}
