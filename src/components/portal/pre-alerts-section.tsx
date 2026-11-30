import Link from "next/link";
import type { ShipmentType } from "@prisma/client";
import { BellRing, ExternalLink, Store } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PreAlertRowActions } from "@/components/portal/pre-alert-actions";
import { PreAlertButton } from "@/components/portal/pre-alert-form";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_ORIGINS, SHIPMENT_LABEL, type OriginOption, type PackageOrigin } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export type PreAlertItem = {
  id: string;
  trackingCode: string;
  store: string | null;
  packageCount: number;
  description: string | null;
  origin: PackageOrigin;
  shipmentType: ShipmentType;
  weightKg: string | null;
  lengthCm: string | null;
  widthCm: string | null;
  heightCm: string | null;
  dims: string | null;
  createdAt: Date;
};

/** Sección visible en el portal con las pre-alertas activas del cliente y acceso directo a crear otra. */
export function PreAlertsSection({
  items,
  defaultOrigin,
  origins = DEFAULT_ORIGINS,
}: {
  items: PreAlertItem[];
  defaultOrigin: PackageOrigin;
  origins?: OriginOption[];
}) {
  return (
    <section
      id="pre-alertas"
      data-tour="c-prealerts"
      className="scroll-mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:p-6"
      aria-labelledby="pre-alerts-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="pre-alerts-title"
            className="flex w-fit items-center gap-2 border-b-2 border-brand pb-1.5 font-display text-lg font-bold uppercase tracking-wide"
          >
            <BellRing className="h-5 w-5 text-brand" /> Mis pre-alertas
            <span className="ml-1 rounded-full bg-accent px-2.5 py-0.5 font-sans text-xs font-semibold text-accent-foreground">
              {items.length}
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Paquetes que avisaste que vienen en camino al almacén. Apenas lleguen se completan con su peso y medidas finales.
          </p>
        </div>
        <PreAlertButton
          defaultOrigin={defaultOrigin}
          origins={origins}
          label="Nueva pre-alerta"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold uppercase tracking-wide text-brand-foreground shadow-sm transition hover:brightness-105"
        />
      </div>

      {items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-background/60 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Todavía no has registrado pre-alertas. Avisa tu número de seguimiento apenas la tienda envíe tu compra.
          </p>
          <PreAlertButton
            defaultOrigin={defaultOrigin}
            origins={origins}
            label="Pre-alertar mi paquete"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-primary/90"
          />
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((p) => (
            <li key={p.id} className="flex flex-col justify-between gap-3 rounded-xl border bg-background p-4 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/portal/paquetes/${p.id}`}
                      className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold hover:text-brand-strong hover:underline"
                    >
                      {p.trackingCode}
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </Link>
                    {p.description ? <p className="text-sm text-foreground/85">{p.description}</p> : null}
                  </div>
                  <Badge className="border-sky-200 bg-sky-50 text-sky-800">Por recibir</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {p.store ? (
                    <Badge className="gap-1 border-brand/30 bg-accent/60 text-accent-foreground">
                      <Store className="h-3 w-3" /> {p.store}
                    </Badge>
                  ) : null}
                  <Badge className="border-border bg-secondary text-secondary-foreground">
                    {p.packageCount} {p.packageCount === 1 ? "paquete" : "paquetes"}
                  </Badge>
                  <OriginBadge origin={p.origin} origins={origins} />
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-2.5 text-xs">
                <div>
                  <dt className="text-muted-foreground">Peso estimado</dt>
                  <dd className="font-medium">{p.weightKg ? `${p.weightKg} kg` : "No indicado"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Dimensiones</dt>
                  <dd className="font-medium">{p.dims ? `${p.dims} cm` : "No indicadas"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Envío</dt>
                  <dd className="font-medium">{SHIPMENT_LABEL[p.shipmentType]}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Pre-alertado el</dt>
                  <dd className="font-medium">{formatDate(p.createdAt)}</dd>
                </div>
              </dl>

              <div className="flex items-center justify-end border-t pt-2.5">
                <PreAlertRowActions item={p} origins={origins} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
