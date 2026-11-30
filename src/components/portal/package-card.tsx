import Link from "next/link";
import type { PackageStatus, ShipmentType } from "@prisma/client";
import type { PackageOrigin, PackagePaymentStatus } from "@/lib/constants";
import { Check, CheckCircle2, Clock, MessageCircle, Receipt } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { SHIPMENT_LABEL } from "@/lib/constants";
import { PACKAGE_STATUSES } from "@/lib/package-flow";
import { getPackageStatusLabel, lastFourTracking } from "@/lib/package-labels";
import type { PackageQuote } from "@/lib/package-pricing";
import { cn, formatDate } from "@/lib/utils";
import { buildWaLink } from "@/lib/whatsapp";

export type ClientPackagePiece = {
  id: string;
  trackingCode: string;
  description: string | null;
  images: { id: string; url: string }[];
};

export type ClientPackage = {
  id: string;
  trackingCode: string;
  description: string | null;
  store: string | null;
  packageCount: number;
  photoUrl?: string | null;
  pieces?: ClientPackagePiece[];
  lotNumber: string | null;
  origin: PackageOrigin;
  status: PackageStatus;
  shipmentType: ShipmentType;
  weightKg: string | null;
  dims: string | null;
  quote?: PackageQuote | null;
  paymentStatus?: PackagePaymentStatus;
  estimatedArrivalDate: Date | null;
  deliveredDate: Date | null;
  receivedAt: Date | null;
  /** Orden a la que está vinculado el paquete (si viene de una orden). */
  order: { id: string; number: number } | null;
};

/** Línea de 5 pasos: el texto del paso 2 depende del origen del paquete. */
export function PackageProgress({ status, origin = "CHINA" }: { status: PackageStatus; origin?: PackageOrigin }) {
  const current = PACKAGE_STATUSES.indexOf(status);
  return (
    <ol className="flex w-full items-start" aria-label="Progreso del paquete">
      {PACKAGE_STATUSES.map((s, i) => {
        const done = i < current || status === "DELIVERED";
        const active = i === current && status !== "DELIVERED";
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? "step" : undefined}>
            {i > 0 ? <span className={cn("absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2", i <= current ? "bg-primary" : "bg-border")} aria-hidden /> : null}
            <span className={cn("relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
              done ? "border-primary bg-primary text-primary-foreground" : active ? "animate-step-pulse border-brand bg-card text-primary" : "border-border bg-card text-muted-foreground")}>
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={cn("mt-1.5 text-[10px] leading-tight sm:text-xs", active ? "font-semibold" : "text-muted-foreground")}>{getPackageStatusLabel(s, origin)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderBadge({ order }: { order: { id: string; number: number } }) {
  // prefetch desactivado: abrir la orden genera un enlace de seguimiento seguro, solo al hacer clic
  return (
    <Link href={`/portal/ordenes/${order.id}`} prefetch={false} title="Ver el detalle de esta orden y su cotización" className="inline-flex items-center rounded-full border border-brand/40 bg-accent/60 px-2.5 py-0.5 text-xs font-medium hover:bg-accent">
      Orden #{order.number}
    </Link>
  );
}

export function PackageCard({
  pkg,
  clientCode,
  whatsappNumber,
}: {
  pkg: ClientPackage;
  clientCode?: string;
  whatsappNumber?: string | null;
}) {
  const last4 = lastFourTracking(pkg.trackingCode);
  const waQuoteUrl =
    pkg.quote && whatsappNumber
      ? buildWaLink(
          whatsappNumber,
          `Hola, soy el cliente #${clientCode ?? "—"}. Quiero consultar los métodos de pago o enviar comprobante del paquete ${pkg.trackingCode} (Últ. 4: ${last4}) · ${pkg.quote.quantity} ${pkg.quote.unitLabel} · Total a pagar: ${pkg.quote.formattedTotal}`,
        )
      : null;
  return (
    <li className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3.5">
          {pkg.photoUrl ? (
            <a
              href={pkg.photoUrl}
              target="_blank"
              rel="noreferrer"
              title="Ver foto del paquete en grande"
              className="group relative shrink-0 overflow-hidden rounded-xl border bg-muted shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pkg.photoUrl}
                alt={`Foto del paquete ${last4}`}
                className="h-20 w-20 object-cover transition-transform group-hover:scale-105"
              />
              <span className="absolute bottom-1 right-1 rounded bg-primary/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                …{last4}
              </span>
            </a>
          ) : null}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/portal/paquetes/${pkg.id}`} className="font-semibold hover:text-primary hover:underline">
                {pkg.description ?? pkg.trackingCode}
              </Link>
              <span
                title={`Últimos 4 dígitos del tracking: ${last4}`}
                className="inline-flex items-center rounded-md bg-primary px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-primary-foreground"
              >
                Últ. 4: {last4}
              </span>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {pkg.trackingCode}{pkg.store ? ` · ${pkg.store}` : ""}{pkg.lotNumber ? ` · Lote ${pkg.lotNumber}` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <OriginBadge origin={pkg.origin} />
              {pkg.order ? <OrderBadge order={pkg.order} /> : null}
            </div>
          </div>
        </div>
        <PackageStatusBadge status={pkg.status} origin={pkg.origin} />
      </div>
      <PackageProgress status={pkg.status} origin={pkg.origin} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <Item label="Cantidad" value={`${pkg.packageCount} ${pkg.packageCount === 1 ? "paquete" : "paquetes"}`} />
        <Item label="Peso" value={pkg.weightKg ? `${pkg.weightKg} kg` : "Por pesar"} />
        <Item label="Dimensiones" value={pkg.dims ? `${pkg.dims} cm` : "Por medir"} />
        <Item label="Tipo de envío" value={SHIPMENT_LABEL[pkg.shipmentType]} />
        <Item label="Recibido en bodega" value={pkg.receivedAt ? formatDate(pkg.receivedAt) : "Aún no llega"} />
        <Item label="Llegada estimada" value={formatDate(pkg.estimatedArrivalDate)} />
        {pkg.status === "DELIVERED" ? <Item label="Entregado el" value={formatDate(pkg.deliveredDate)} /> : null}
      </dl>

      {pkg.quote ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300/80 bg-emerald-50/75 px-4 py-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-900">
                <Receipt className="h-3.5 w-3.5" /> Cotización de envío
              </p>
              {pkg.paymentStatus === "PAID" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Pagado
                </span>
              ) : pkg.paymentStatus === "PROOF_SENT" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                  <Clock className="h-3 w-3" /> Comprobante en revisión
                </span>
              ) : null}
            </div>
            <p className="font-mono text-xs text-emerald-950 sm:text-sm">
              {pkg.quote.quantity} {pkg.quote.unitLabel} × {pkg.quote.sign}{pkg.quote.ratePerUnit}/{pkg.quote.unitLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <span className="block text-[11px] font-medium text-emerald-800">
                {pkg.paymentStatus === "PAID" ? "Pagado" : "Total a pagar"}
              </span>
              <span className="font-display text-lg font-extrabold tabular-nums text-emerald-900">
                {pkg.quote.formattedTotal}
              </span>
            </div>
            {waQuoteUrl && pkg.paymentStatus !== "PAID" ? (
              <a
                href={waQuoteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Pagar / Enviar comprobante
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      {pkg.pieces && pkg.pieces.length > 0 ? (
        <div className="space-y-2.5 border-t pt-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Paquetes incluidos ({pkg.pieces.length})
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {pkg.pieces.map((pc, idx) => {
              const pieceLast4 = lastFourTracking(pc.trackingCode);
              return (
                <li key={pc.id} className="space-y-2 rounded-xl border bg-muted/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono text-xs font-semibold break-all">
                      #{idx + 1} · {pc.trackingCode}
                    </span>
                    <span className="rounded bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-primary-foreground">
                      Últ. 4: {pieceLast4}
                    </span>
                  </div>
                  {pc.description ? <p className="text-xs text-muted-foreground">{pc.description}</p> : null}
                  {pc.images.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {pc.images.map((img, imgIdx) => (
                        <a
                          key={img.id}
                          href={img.url}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver foto en grande"
                          className="group relative h-16 w-16 overflow-hidden rounded-lg border bg-card shadow-sm"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={`Foto ${imgIdx + 1} del paquete ${pieceLast4}`}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-1 font-mono text-[9px] font-bold text-white">
                            …{pieceLast4}
                          </span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
