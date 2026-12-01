import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquareReply,
  PackageCheck,
  Plus,
  Receipt,
  ShoppingBag,
  Truck,
  UserPlus,
  Wallet,
} from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/orders/status-badge";
import { managePackageDelivery, updatePackagePaymentStatus } from "@/actions/warehouse";
import { getDashboardData, type MoneyByCurrency } from "@/services/dashboard.service";
import { lastFourTracking } from "@/lib/package-labels";
import { DELIVERY_METHOD_LABEL, DELIVERY_METHOD_STYLE, SHIPMENT_LABEL, STATUS_DOT, STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { cn, formatDate, formatMoney } from "@/lib/utils";

export const metadata = { title: "Resumen" };

function MoneyList({ rows }: { rows: MoneyByCurrency }) {
  if (rows.length === 0) return <p className="font-display text-3xl font-semibold text-muted-foreground">—</p>;
  return (
    <div className="space-y-0.5">
      {rows.map((r) => (
        <p key={r.currency} className="font-display text-2xl font-semibold leading-tight">{formatMoney(r.amount, r.currency)}</p>
      ))}
    </div>
  );
}

function Kpi({
  label,
  hint,
  href,
  icon: Icon,
  iconClassName,
  accentClassName,
  children,
}: {
  label: string;
  hint?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  accentClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="group block">
      <Card className={cn("h-full transition-all group-hover:-translate-y-0.5 group-hover:shadow-md", accentClassName)}>
        <CardContent className="flex h-full flex-col justify-between gap-2 p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", iconClassName)}>
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <div>{children}</div>
          {hint ? (
            <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{hint}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </p>
          ) : null}
        </CardContent>
      </Card>
    </Link>
  );
}

function AttentionItem({
  href,
  count,
  label,
  icon: Icon,
}: {
  href: string;
  count: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const urgent = count > 0;
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center justify-between gap-3 rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-sm",
        urgent
          ? "border-brand/40 bg-accent/35 hover:bg-accent/50"
          : "border-border/70 bg-background/60 text-muted-foreground hover:bg-muted/70 hover:text-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            urgent ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className={cn("truncate", urgent ? "font-medium text-foreground" : "")}>
          <strong className={urgent ? "text-foreground" : ""}>{count}</strong> {label}
        </span>
      </span>
      <ArrowRight
        className={cn(
          "h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5",
          urgent ? "text-brand-strong" : "text-muted-foreground/60",
        )}
      />
    </Link>
  );
}

export default async function DashboardPage() {
  const d = await getDashboardData();
  const counts = Object.values(d.statusCounts);
  const max = Math.max(1, ...counts);
  const totalOrders = counts.reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        title="Resumen"
        description="Cómo va tu negocio este mes."
        actions={
          <>
            <Link href="/admin/orders/new" className={buttonVariants()}><Plus className="h-4 w-4" /> Nueva orden</Link>
            <Link href="/admin/clients/new" className={buttonVariants({ variant: "outline" })}><UserPlus className="h-4 w-4" /> Nuevo cliente</Link>
          </>
        }
      />

      <div data-tour="dash-kpis" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Órdenes activas"
          hint="Cotizadas, aprobadas, compradas o en tránsito"
          href="/admin/orders"
          icon={ShoppingBag}
          iconClassName="bg-primary/10 text-primary"
        >
          <p className="font-display text-4xl font-semibold">{d.activeCount}</p>
        </Kpi>
        <Kpi
          label="Facturado este mes"
          hint="Órdenes aprobadas en el mes"
          href="/admin/orders?view=list"
          icon={Receipt}
          iconClassName="bg-accent text-accent-foreground"
        >
          <MoneyList rows={d.billed} />
        </Kpi>
        <Kpi
          label="Cobrado este mes"
          hint="Pagos confirmados"
          href="/admin/payments"
          icon={CheckCircle2}
          iconClassName="bg-emerald-100 text-emerald-700"
        >
          <MoneyList rows={d.collected} />
        </Kpi>
        <Kpi
          label="Saldo pendiente por cobrar"
          hint="De órdenes aprobadas en adelante"
          href="/admin/orders?view=list"
          icon={Clock}
          iconClassName="bg-brand/15 text-brand-strong"
          accentClassName={d.pending.length > 0 ? "border-brand/35" : undefined}
        >
          <MoneyList rows={d.pending} />
        </Kpi>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card data-tour="dash-status" className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Órdenes por estado</CardTitle>
            <span className="text-xs text-muted-foreground">{totalOrders} total</span>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {STATUS_ORDER.map((s) => {
              const count = d.statusCounts[s];
              const pct = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;
              return (
                <div key={s} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-muted-foreground">{STATUS_LABEL[s]}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-all", STATUS_DOT[s])} style={{ width: `${(count / max) * 100}%` }} />
                  </div>
                  <span className="w-16 shrink-0 text-right tabular-nums">
                    <strong className="font-semibold">{count}</strong>
                    <span className="ml-1 text-xs text-muted-foreground">{pct}%</span>
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card data-tour="dash-attention">
          <CardHeader><CardTitle>Requiere tu atención</CardTitle></CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <AttentionItem
              href="/admin/orders"
              count={d.quotesResponded}
              label="cotización(es) respondida(s)"
              icon={MessageSquareReply}
            />
            <AttentionItem
              href="/admin/payments?status=PENDING"
              count={d.toVerify + d.packageProofsCount}
              label="pago(s) pendiente(s) por confirmar"
              icon={Wallet}
            />
            <AttentionItem
              href="/admin/packages?status=PRE_ALERT"
              count={d.preAlertsCount}
              label="pre-alerta(s) por recibir"
              icon={PackageCheck}
            />
            <AttentionItem
              href="/admin/packages?delivery=REQUESTED"
              count={d.deliveryRequestsCount}
              label="solicitud(es) de retiro / entrega"
              icon={Truck}
            />
          </CardContent>
        </Card>
      </div>

      {d.recentDeliveryRequests.length > 0 ? (
        <Card data-tour="dash-delivery-requests" className="mt-6 border-indigo-300/80 bg-indigo-50/30 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Truck className="h-4 w-4" />
              </span>
              Solicitudes de retiro / delivery / envío nacional ({d.deliveryRequestsCount})
            </CardTitle>
            <Link href="/admin/packages?delivery=REQUESTED" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong hover:underline">
              Gestionar en Paquetes <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-indigo-200/70">
              {d.recentDeliveryRequests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/clients/${r.clientId}`} className="font-semibold hover:text-brand-strong hover:underline">
                        {r.clientName}
                      </Link>
                      <span className="font-mono text-xs text-muted-foreground">{r.clientCode}</span>
                      <Badge className={DELIVERY_METHOD_STYLE[r.deliveryMethod]}>
                        {DELIVERY_METHOD_LABEL[r.deliveryMethod]}
                        {r.deliveryAgency ? ` · ${r.deliveryAgency}` : ""}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Guía <span className="font-mono font-semibold text-foreground">{r.trackingCode}</span> (…{lastFourTracking(r.trackingCode)})
                      {r.deliveryAddress ? <> · {r.deliveryAddress}</> : null}
                      {r.deliveryNotes ? <> · Nota: {r.deliveryNotes}</> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      action={managePackageDelivery.bind(null, {
                        packageId: r.id,
                        method: r.deliveryMethod,
                        status: "CONFIRMED",
                        agency: r.deliveryAgency,
                        address: r.deliveryAddress,
                        notes: r.deliveryNotes,
                      })}
                    >
                      Confirmar entrega
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {d.recentPackageProofs.length > 0 ? (
        <Card data-tour="dash-pkg-proofs" className="mt-6 border-amber-300/80 bg-amber-50/30 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white">
                <Wallet className="h-4 w-4" />
              </span>
              Pagos del portal pendientes por confirmar ({d.packageProofsCount})
            </CardTitle>
            <Link href="/admin/payments?status=PENDING" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong hover:underline">
              Ir a Pagos <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-amber-200/70">
              {d.recentPackageProofs.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/clients/${p.clientId}`} className="font-semibold hover:text-brand-strong hover:underline">
                        {p.clientName}
                      </Link>
                      <span className="font-mono text-xs text-muted-foreground">{p.clientCode}</span>
                      <OriginBadge origin={p.origin} />
                      <Badge className="border-amber-300 bg-amber-100 text-amber-900">Pendiente por confirmar</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Guía <span className="font-mono font-semibold text-foreground">{p.trackingCode}</span> (…{lastFourTracking(p.trackingCode)})
                      {p.amountFormatted ? <> · <strong className="font-mono text-emerald-800">{p.amountFormatted}</strong></> : null}
                      {p.paymentProofNote ? <> · Ref: {p.paymentProofNote}</> : null}
                      {p.paymentSubmittedAt ? <> · {formatDate(p.paymentSubmittedAt, true)}</> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {p.paymentProofUrl ? (
                      <a
                        href={p.paymentProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted"
                      >
                        <FileText className="h-3.5 w-3.5" /> Comprobante
                      </a>
                    ) : null}
                    <ActionButton action={updatePackagePaymentStatus.bind(null, p.id, "PAID")}>
                      Confirmar
                    </ActionButton>
                    <ActionButton
                      action={updatePackagePaymentStatus.bind(null, p.id, "UNPAID")}
                      variant="ghost"
                      className="text-destructive"
                    >
                      Rechazar
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card data-tour="dash-prealerts">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Pre-alertas recientes</CardTitle>
            <Link href="/admin/packages?status=PRE_ALERT" className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong hover:underline">
              Ver todas ({d.preAlertsCount}) <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {d.recentPreAlerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No hay pre-alertas pendientes por recibir.</p>
            ) : (
              <ul className="divide-y">
                {d.recentPreAlerts.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/admin/packages?status=PRE_ALERT&q=${encodeURIComponent(p.trackingCode)}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-muted/40"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold">{p.trackingCode}</span>
                          {p.store ? (
                            <Badge className="border-brand/30 bg-accent/60 text-accent-foreground">{p.store}</Badge>
                          ) : null}
                          <Badge className="border-border bg-secondary text-secondary-foreground">
                            {p.packageCount} paq.
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{p.clientCode}</span> · {p.clientName} · {SHIPMENT_LABEL[p.shipmentType]}
                          {p.weightKg ? ` · ${p.weightKg} kg` : ""}
                          {p.dims ? ` · ${p.dims} cm` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OriginBadge origin={p.origin} />
                        <span className="text-xs text-muted-foreground">{formatDate(p.createdAt)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card data-tour="dash-recent">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Últimas órdenes</CardTitle>
            <Link href="/admin/orders?view=list" className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong hover:underline">
              Ver todas ({totalOrders}) <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {d.recent.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay órdenes. Crea la primera con «Nueva orden».</p>
            ) : (
              <ul className="divide-y">
                {d.recent.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-muted/40">
                      <span className="min-w-0">
                        <span className="font-medium">#{o.number}</span> <span className="text-muted-foreground">· {o.clientName}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-sm">{formatMoney(o.total, o.currency)}</span>
                        <StatusBadge status={o.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
