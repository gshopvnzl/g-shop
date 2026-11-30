import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, CheckCircle2, CreditCard, ExternalLink, FileText, History, MessageCircle, Package, Receipt, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand/logo";
import { LogisticsIllustration } from "@/components/auth/logistics-illustration";
import { PortalAmbientBackdrop } from "@/components/portal/ambient-backdrop";
import { ItemStatusBadge, StatusBadge } from "@/components/orders/status-badge";
import { StatusStepper } from "@/components/orders/status-stepper";
import { TotalsBreakdown } from "@/components/orders/totals-breakdown";
import { QuoteReview } from "@/components/portal/quote-review";
import { OrderPackages, type OrderPackage } from "@/components/portal/order-packages";
import { resolvePackageQuote } from "@/lib/package-pricing";
import { findOrderByToken } from "@/services/access-token.service";
import { getAllOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { DOC_TYPE_LABEL, PAYMENT_METHOD_LABEL, PORTAL_FLOW, STATUS_LABEL } from "@/lib/constants";
import { D, round2 } from "@/lib/totals";
import { formatDate, formatMoney } from "@/lib/utils";
import { normalizeWhatsappPhone } from "@/lib/whatsapp";
import type { OrderStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function PortalPage(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;

  const data = await findOrderByToken(token).catch(() => null);
  if (!data) notFound(); // mismo 404 para enlace inexistente, vencido o revocado
  const { order, packages: rawPackages, packagesMode } = data;
  const [settings, accounts, allOrigins] = await Promise.all([
    getSettings(),
    prisma.paymentAccount.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    getAllOrigins(),
  ]);

  const packages: OrderPackage[] = rawPackages.map((p) => {
    const weightStr = p.weightKg?.toString() ?? null;
    return {
      id: p.id, trackingCode: p.trackingCode, description: p.description, store: p.store, photoUrl: p.photoUrl, pieces: p.pieces ?? [], origin: p.origin, status: p.status, shipmentType: p.shipmentType,
      weightKg: weightStr,
      dims: p.lengthCm && p.widthCm && p.heightCm ? `${p.lengthCm.toString()} × ${p.widthCm.toString()} × ${p.heightCm.toString()}` : null,
      quote: resolvePackageQuote(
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
      ),
      estimatedArrivalDate: p.estimatedArrivalDate, deliveredDate: p.deliveredDate,
    };
  });

  const expired = !!order.quoteExpiresAt && order.quoteExpiresAt < new Date();
  const reviewing = order.status === "QUOTED" && !expired;
  const balanceNum = D(order.balanceDue.toString());
  const owes = balanceNum.gt(0) && ["QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"].includes(order.status);
  const paidFull = balanceNum.lte(0) && ["APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"].includes(order.status);
  const firstName = order.client.name.split(" ")[0];

  const dates: Partial<Record<OrderStatus, string>> = {};
  for (const h of order.history) dates[h.toStatus] = formatDate(h.createdAt);

  const hasTracking = order.carrier || order.trackingNumber || order.trackingUrl || order.estimatedDelivery;
  const wa = settings.whatsappNumber ? `https://wa.me/${normalizeWhatsappPhone(settings.whatsappNumber)}` : null;

  return (
    <div className="relative min-h-screen bg-background">
      <PortalAmbientBackdrop subtle />

      <main className="relative z-10 mx-auto max-w-4xl space-y-6 px-4 py-6 pb-20 sm:px-6 sm:py-10">
        {/* ───── Cabecera Hero de la orden ───── */}
        <section className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-card to-muted/60 p-6 shadow-sm sm:p-8">
          <LogisticsIllustration className="pointer-events-none absolute inset-0 h-full w-full text-primary/[0.11]" />
          <div className="relative space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <BrandLogo name={settings.businessName} logoUrl={settings.logoUrl} className="h-9 sm:h-11" />
              <div className="flex items-center gap-2">
                <StatusBadge status={order.status} />
                <Link
                  href="/portal"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card/90 px-3.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-muted"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Mi panel
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center rounded-full bg-accent px-3 py-0.5 font-mono text-xs font-bold text-accent-foreground">
                  Orden #{order.number}
                </span>
                <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Hola, {firstName}</h1>
                <p className="text-sm text-muted-foreground">Aquí puedes seguir el avance, productos, paquetes y pagos de tu orden.</p>
              </div>

              {order.status !== "DRAFT" ? (
                <div className="grid w-full grid-cols-3 gap-2 sm:w-auto sm:gap-3">
                  <div className="rounded-xl border border-border/70 bg-card/90 px-3 py-2.5 text-center shadow-sm backdrop-blur-sm sm:px-3.5 sm:text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">Total</p>
                    <p className="font-display text-sm font-bold tabular-nums sm:text-base">{formatMoney(order.total.toString(), order.currency)}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-card/90 px-3 py-2.5 text-center shadow-sm backdrop-blur-sm sm:px-3.5 sm:text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">Pagado</p>
                    <p className="font-display text-sm font-bold tabular-nums text-emerald-700 sm:text-base">{formatMoney(order.paidAmount.toString(), order.currency)}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-card/90 px-3 py-2.5 text-center shadow-sm backdrop-blur-sm sm:px-3.5 sm:text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">Saldo</p>
                    {paidFull ? (
                      <p className="inline-flex items-center gap-1 font-display text-sm font-bold text-emerald-700 sm:text-base">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Pagada
                      </p>
                    ) : (
                      <p className={`font-display text-sm font-bold tabular-nums sm:text-base ${owes ? "text-amber-700" : "text-foreground"}`}>
                        {formatMoney(order.balanceDue.toString(), order.currency)}
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/95 p-4 shadow-sm sm:p-5">
              {order.status === "DRAFT" ? (
                <p className="text-sm text-muted-foreground">Estamos preparando tu cotización. Te avisaremos apenas esté lista para revisar.</p>
              ) : (
                <StatusStepper status={order.status} steps={PORTAL_FLOW} dates={dates} />
              )}
            </div>
          </div>
        </section>

        {order.clientNotes ? (
          <p className="rounded-2xl border border-brand/30 bg-accent/60 px-5 py-3.5 text-sm font-medium text-accent-foreground shadow-sm">
            {order.clientNotes}
          </p>
        ) : null}

        {/* ───── Envío ───── */}
        {hasTracking ? (
          <Card className="rounded-2xl border-border/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand-strong">
                  <Truck className="h-4 w-4" />
                </span>
                Información de envío
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                {order.carrier ? (
                  <div className="rounded-xl border bg-background/70 p-3">
                    <p className="text-xs text-muted-foreground">Transportista</p>
                    <p className="mt-0.5 font-semibold uppercase">{order.carrier}</p>
                  </div>
                ) : null}
                {order.trackingNumber ? (
                  <div className="rounded-xl border bg-background/70 p-3">
                    <p className="text-xs text-muted-foreground">Número de guía</p>
                    <p className="mt-0.5 select-all font-mono text-sm font-semibold">{order.trackingNumber}</p>
                  </div>
                ) : null}
                {order.estimatedDelivery ? (
                  <div className="rounded-xl border bg-background/70 p-3">
                    <p className="text-xs text-muted-foreground">Entrega estimada</p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" /> {formatDate(order.estimatedDelivery)}
                    </p>
                  </div>
                ) : null}
              </div>
              {order.trackingUrl ? (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                >
                  Rastrear envío <ExternalLink className="h-4 w-4" />
                </a>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {/* ───── Productos ───── */}
        {order.status !== "DRAFT" ? (
          <Card className="rounded-2xl border-border/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Package className="h-4 w-4" />
                </span>
                {reviewing ? "Revisa y aprueba tu cotización" : `Tus productos (${order.items.length})`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {order.status === "QUOTED" && expired ? (
                <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Esta cotización venció. Escríbele a tu Personal Shopper para renovarla.
                </p>
              ) : null}

              {reviewing ? (
                <QuoteReview
                  token={token}
                  currency={order.currency}
                  deadline={order.quoteExpiresAt ? formatDate(order.quoteExpiresAt) : null}
                  params={{
                    feeType: order.feeType,
                    feeValue: order.feeValue.toString(),
                    shippingCost: order.shippingCost.toString(),
                    taxesAmount: order.taxesAmount.toString(),
                    commissionsAmount: order.commissionsAmount.toString(),
                    discountAmount: order.discountAmount.toString(),
                  }}
                  items={order.items.map((i) => ({
                    id: i.id,
                    title: i.title,
                    detail: [i.size && `Talla ${i.size}`, i.color, i.variant].filter(Boolean).join(" · "),
                    quantity: i.quantity,
                    unitPrice: i.unitPrice.toString(),
                    status: i.status,
                    reason: i.rejectionReason,
                    images: i.images.map((im) => im.url),
                  }))}
                />
              ) : (
                <ul className="space-y-3">
                  {order.items.map((i) => (
                    <li key={i.id} className="rounded-xl border border-border/80 bg-background/70 p-4 transition-all hover:shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <p className={i.status === "REJECTED" ? "font-semibold line-through text-muted-foreground" : "font-semibold text-foreground"}>
                            {i.title}
                          </p>
                          {[i.size && `Talla ${i.size}`, i.color, i.variant].filter(Boolean).length > 0 ? (
                            <p className="text-xs text-muted-foreground">
                              {[i.size && `Talla ${i.size}`, i.color, i.variant].filter(Boolean).join(" · ")}
                            </p>
                          ) : null}
                          <p className="text-sm">
                            <span className="text-muted-foreground">{i.quantity} × {formatMoney(i.unitPrice.toString(), order.currency)} =</span>{" "}
                            <strong className="font-display font-bold">
                              {formatMoney(round2(D(i.unitPrice.toString()).times(i.quantity)).toFixed(2), order.currency)}
                            </strong>
                          </p>
                        </div>
                        <ItemStatusBadge status={i.status} />
                      </div>
                      {i.images.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2.5">
                          {i.images.map((im) => (
                            <a key={im.id} href={im.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border bg-card">
                              <img src={im.url} alt={`Foto de ${i.title}`} className="h-28 w-28 object-cover transition-transform hover:scale-105" />
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}

        {/* ───── Paquetes en bodega ───── */}
        {order.status !== "DRAFT" ? <OrderPackages packages={packages} mode={packagesMode} /> : null}

        {/* ───── Presupuesto + Pagos ───── */}
        {order.status !== "DRAFT" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl border-border/80 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Receipt className="h-4 w-4" />
                  </span>
                  Desglose del presupuesto
                </CardTitle>
              </CardHeader>
              <CardContent><TotalsBreakdown order={order} /></CardContent>
            </Card>

            {order.payments.length > 0 ? (
              <Card className="rounded-2xl border-border/80 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                      <CreditCard className="h-4 w-4" />
                    </span>
                    Pagos recibidos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-border/70 text-sm">
                    {order.payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                        <span>
                          <span className="font-medium">{PAYMENT_METHOD_LABEL[p.method]}</span>
                          <span className="block text-xs text-muted-foreground">{formatDate(p.paidAt)}</span>
                        </span>
                        <strong className="font-display text-base font-bold tabular-nums">
                          {formatMoney(p.amount.toString(), p.currency)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}

        {/* ───── Cómo pagar ───── */}
        {owes && accounts.length > 0 ? (
          <Card className="rounded-2xl border-brand/35 bg-card shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand-strong">
                  <CreditCard className="h-4 w-4" />
                </span>
                Cómo pagar
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Saldo pendiente: <strong className="text-foreground">{formatMoney(order.balanceDue.toString(), order.currency)}</strong>. Una vez que pagues, envía tu comprobante por WhatsApp.
              </p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {accounts.map((a) => (
                  <li key={a.id} className="rounded-xl border bg-background/80 p-3.5 text-sm">
                    <p className="font-semibold">{PAYMENT_METHOD_LABEL[a.method]} <span className="font-normal text-muted-foreground">· {a.currency}</span></p>
                    <p className="text-xs text-muted-foreground">{a.label}</p>
                    <dl className="mt-2 space-y-1">
                      {Object.entries(a.details as Record<string, string>).map(([k, v]) => (
                        <div key={k} className="text-xs"><span className="text-muted-foreground">{k}:</span> <span className="select-all font-medium">{v}</span></div>
                      ))}
                    </dl>
                    {a.instructions ? <p className="mt-2 text-xs italic text-muted-foreground">{a.instructions}</p> : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        {/* ───── Documentos ───── */}
        {order.documents.length > 0 ? (
          <Card className="rounded-2xl border-border/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-4 w-4" />
                </span>
                Facturas y recibos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 sm:grid-cols-2 text-sm">
                {order.documents.map((d) => (
                  <li key={d.id}>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border bg-background/70 px-3.5 py-2.5 transition-colors hover:bg-muted"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                        <FileText className="h-4 w-4 shrink-0 text-brand-strong" />
                        <span className="truncate">{d.name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{DOC_TYPE_LABEL[d.type]}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        {/* ───── Movimientos ───── */}
        {order.history.length > 0 && order.status !== "DRAFT" ? (
          <Card className="rounded-2xl border-border/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                  <History className="h-4 w-4" />
                </span>
                Movimientos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2.5 border-l-2 border-border pl-4 text-sm">
                {[...order.history].reverse().map((h, idx) => (
                  <li key={h.id} className="relative">
                    <span
                      className={`absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full ${idx === 0 ? "bg-brand ring-4 ring-brand/20" : "bg-primary"}`}
                    />
                    <strong>{STATUS_LABEL[h.toStatus]}</strong>{" "}
                    <span className="text-xs text-muted-foreground">· {formatDate(h.createdAt, true)}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ) : null}

        {/* ───── CTA WhatsApp ───── */}
        {wa ? (
          <div className="pt-2 text-center">
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />{" "}
              {settings.businessName.trim() ? `Escribirle a ${settings.businessName} por WhatsApp` : "Escribir por WhatsApp"}
            </a>
          </div>
        ) : null}
      </main>
    </div>
  );
}
