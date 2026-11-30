import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusStepper } from "@/components/orders/status-stepper";
import { StatusActions } from "@/components/orders/status-actions";
import { WhatsAppButton, CopyPortalLink } from "@/components/orders/share-buttons";
import { ItemCard } from "@/components/orders/item-card";
import { ItemFields } from "@/components/orders/item-fields";
import { OrderParamsFields } from "@/components/orders/order-params-form";
import { TotalsBreakdown } from "@/components/orders/totals-breakdown";
import { PaymentsPanel } from "@/components/payments/payments-panel";
import { DocumentsPanel } from "@/components/orders/documents-panel";
import { addItem } from "@/actions/order-items";
import { setTracking, updateOrderParams } from "@/actions/orders";
import { TRANSITIONS } from "@/services/order-transitions";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { STATUS_FLOW, STATUS_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import type { OrderStatus } from "@prisma/client";

export async function generateMetadata(props: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await props.params;
  const o = await prisma.order.findUnique({ where: { id: orderId }, select: { number: true } });
  return { title: o ? `Orden #${o.number}` : "Orden" };
}

export default async function OrderDetailPage(props: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await props.params;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      client: { select: { id: true, name: true, phone: true } },
      items: { orderBy: { position: "asc" }, include: { images: { orderBy: { position: "asc" } } } },
      payments: { orderBy: { paidAt: "desc" } },
      documents: { orderBy: { createdAt: "desc" } },
      packages: { orderBy: { createdAt: "desc" }, select: { id: true, trackingCode: true, description: true, origin: true, status: true } },
      history: { orderBy: { createdAt: "desc" }, include: { changedBy: { select: { name: true } } } },
    },
  });
  if (!order) notFound();

  const draft = order.status === "DRAFT";
  const dates: Partial<Record<OrderStatus, string>> = {
    DRAFT: formatDate(order.createdAt),
    QUOTED: order.quoteSentAt ? formatDate(order.quoteSentAt) : "",
    APPROVED: order.approvedAt ? formatDate(order.approvedAt) : "",
    PURCHASED: order.purchasedAt ? formatDate(order.purchasedAt) : "",
    IN_TRANSIT: order.shippedAt ? formatDate(order.shippedAt) : "",
    DELIVERED: order.deliveredAt ? formatDate(order.deliveredAt) : "",
  };

  return (
    <>
      <PageHeader
        title={`Orden #${order.number}`}
        description={`${order.client.name} · creada el ${formatDate(order.createdAt)}`}
        actions={
          <>
            <StatusBadge status={order.status} />
            <WhatsAppButton orderId={order.id} />
            <CopyPortalLink orderId={order.id} />
          </>
        }
      />

      <Card data-tour="od-stepper" className="mb-6">
        <CardContent className="p-5">
          <StatusStepper status={order.status} steps={STATUS_FLOW} dates={dates} />
          {order.status === "CANCELLED" && order.cancelReason ? <p className="mt-3 text-sm text-muted-foreground">Motivo: {order.cancelReason}</p> : null}
          {order.status === "QUOTED" && order.quoteRespondedAt ? (
            <p className="mt-3 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
              El cliente respondió la cotización el {formatDate(order.quoteRespondedAt, true)}. Revisa qué productos aprobó o rechazó abajo.
            </p>
          ) : null}
          {order.status === "QUOTED" && order.quoteExpiresAt ? <p className="mt-2 text-xs text-muted-foreground">La cotización vence el {formatDate(order.quoteExpiresAt)}.</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card data-tour="od-items">
            <CardHeader>
              <CardTitle>Productos ({order.items.length})</CardTitle>
              <CardDescription>
                {draft ? "Edita libremente mientras la orden esté en borrador." : "Para modificar productos devuelve la orden a «Borrador» (se invalida la cotización)."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.items.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Aún no hay productos. Añade el primero abajo.</p> : null}
              <ul className="space-y-3">
                {order.items.map((it) => <ItemCard key={it.id} item={it} order={order} />)}
              </ul>
              {draft ? (
                <details className="rounded-md border border-dashed bg-background p-4" open={order.items.length === 0}>
                  <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Plus className="h-4 w-4" /> Añadir producto</summary>
                  <div className="mt-4">
                    <ActionForm action={addItem.bind(null, order.id)} submitLabel="Añadir producto" resetOnSuccess>
                      <ItemFields />
                    </ActionForm>
                  </div>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card data-tour="od-docs">
            <CardHeader><CardTitle>Documentos</CardTitle><CardDescription>Facturas, recibos y guías que el cliente puede descargar.</CardDescription></CardHeader>
            <CardContent><DocumentsPanel orderId={order.id} documents={order.documents} /></CardContent>
          </Card>

          <Card data-tour="od-packages">
            <CardHeader>
              <CardTitle>Paquetes en bodega ({order.packages.length})</CardTitle>
              <CardDescription>Paquetes vinculados a esta orden. Se vinculan al registrarlos o editarlos en Paquetes / Bodega.</CardDescription>
            </CardHeader>
            <CardContent>
              {order.packages.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no hay paquetes vinculados a esta orden.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {order.packages.map((pk) => (
                    <li key={pk.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                      <Link href={`/admin/packages?q=${encodeURIComponent(pk.trackingCode)}`} className="min-w-0">
                        <span className="font-mono text-xs text-primary hover:underline">{pk.trackingCode}</span>
                        {pk.description ? <span className="block text-xs text-muted-foreground">{pk.description}</span> : null}
                      </Link>
                      <span className="flex items-center gap-2"><OriginBadge origin={pk.origin} /><PackageStatusBadge status={pk.status} origin={pk.origin} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card data-tour="od-history">
            <CardHeader><CardTitle>Historial</CardTitle></CardHeader>
            <CardContent>
              <ol className="space-y-3 border-l pl-4">
                {order.history.map((h) => (
                  <li key={h.id} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <p>
                      {h.fromStatus ? <>{STATUS_LABEL[h.fromStatus]} → <strong>{STATUS_LABEL[h.toStatus]}</strong></> : <strong>{STATUS_LABEL[h.toStatus]}</strong>}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(h.createdAt, true)}{h.changedBy ? ` · ${h.changedBy.name}` : " · Cliente"}{h.note ? ` · ${h.note}` : ""}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card data-tour="od-status">
            <CardHeader><CardTitle>Cambiar estado</CardTitle></CardHeader>
            <CardContent>
              <StatusActions orderId={order.id} version={order.version} allowed={TRANSITIONS[order.status]} currentStatus={order.status} />
            </CardContent>
          </Card>

          <Card data-tour="od-budget">
            <CardHeader><CardTitle>Presupuesto</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <TotalsBreakdown order={order} />
              {draft ? (
                <details className="rounded-md border bg-background p-3">
                  <summary className="cursor-pointer text-sm font-medium">Editar tarifas y notas</summary>
                  <div className="mt-3">
                    <ActionForm action={updateOrderParams.bind(null, order.id)}>
                      <OrderParamsFields order={order} />
                    </ActionForm>
                  </div>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card data-tour="od-payments">
            <CardHeader><CardTitle>Pagos</CardTitle></CardHeader>
            <CardContent><PaymentsPanel order={order} payments={order.payments} /></CardContent>
          </Card>

          <Card data-tour="od-tracking">
            <CardHeader><CardTitle>Envío y rastreo</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={setTracking.bind(null, order.id)}>
                <div className="grid gap-3">
                  <Field label="Transportista"><Input name="carrier" defaultValue={order.carrier ?? ""} placeholder="DHL, FedEx, MRW…" /></Field>
                  <Field label="Número de guía"><Input name="trackingNumber" defaultValue={order.trackingNumber ?? ""} /></Field>
                  <Field label="Enlace de rastreo"><Input name="trackingUrl" type="url" defaultValue={order.trackingUrl ?? ""} placeholder="https://…" /></Field>
                  <Field label="Entrega estimada"><Input name="estimatedDelivery" type="date" defaultValue={order.estimatedDelivery?.toISOString().slice(0, 10) ?? ""} /></Field>
                </div>
              </ActionForm>
            </CardContent>
          </Card>

          <p className="text-sm text-muted-foreground">
            Cliente: <Link className="text-primary underline" href={`/admin/clients/${order.client.id}`}>{order.client.name}</Link>
          </p>
        </div>
      </div>
    </>
  );
}
