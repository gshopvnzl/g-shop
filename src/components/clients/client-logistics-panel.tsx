"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PackageStatus } from "@prisma/client";
import {
  Boxes,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCheck2,
  History,
  Loader2,
  Mail,
  MessageCircle,
  PackagePlus,
  Printer,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { bulkUpdatePackageStatus, deletePackage, sendPackagePaymentReminder, updatePackagePaymentStatus } from "@/actions/warehouse";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageDeliveryButton } from "@/components/bodega/package-delivery-dialog";
import { PackageEditButton } from "@/components/bodega/package-edit-dialog";
import { PackageForm } from "@/components/bodega/package-form";
import { PackagePiecesButton } from "@/components/bodega/package-pieces-dialog";
import { PackageReceiveButton } from "@/components/bodega/package-receive-dialog";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import {
  DELIVERY_METHOD_LABEL,
  DELIVERY_METHOD_STYLE,
  DELIVERY_STATUS_LABEL,
  DELIVERY_STATUS_STYLE,
  PACKAGE_PAYMENT_LABEL,
  PACKAGE_PAYMENT_STYLE,
  PACKAGE_STATUS_LABEL,
  SHIPMENT_LABEL,
  type OriginOption,
} from "@/lib/constants";
import { allowedNextStatuses } from "@/lib/package-flow";
import { getPackageStatusLabel, lastFourTracking } from "@/lib/package-labels";
import { buildWaLink } from "@/lib/whatsapp";
import type { ClientLogisticsOverview } from "@/services/client-logistics.service";

type TabFilter = "ACTIVE" | "DELIVERED" | "ALL" | "PRE_ALERT" | "READY_FOR_PICKUP";

export function ClientLogisticsPanel({
  clientId,
  clientName,
  clientCode,
  clientPhone,
  defaultOrigin,
  activeOrigins,
  overview,
}: {
  clientId: string;
  clientName: string;
  clientCode: string;
  clientPhone: string | null;
  defaultOrigin: string;
  activeOrigins: OriginOption[];
  overview: ClientLogisticsOverview;
}) {
  const router = useRouter();
  const { stats, rows, byOrigin } = overview;

  const [tab, setTab] = useState<TabFilter>(stats.activePackages > 0 ? "ACTIVE" : "ALL");
  const [originFilter, setOriginFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    return rows.filter((r) => {
      if (tab === "ACTIVE" && r.status === "DELIVERED") return false;
      if (tab === "DELIVERED" && r.status !== "DELIVERED") return false;
      if (tab === "PRE_ALERT" && r.status !== "PRE_ALERT") return false;
      if (tab === "READY_FOR_PICKUP" && r.status !== "READY_FOR_PICKUP") return false;
      if (originFilter && r.origin !== originFilter) return false;
      if (q) {
        const hitMain = r.trackingCode.includes(q);
        const hitPiece = r.pieces.some((pc) => pc.trackingCode.includes(q));
        const hitStore = (r.store ?? "").toUpperCase().includes(q);
        const hitDesc = (r.description ?? "").toUpperCase().includes(q);
        const hitLot = (r.lotNumber ?? "").toUpperCase().includes(q);
        if (!hitMain && !hitPiece && !hitStore && !hitDesc && !hitLot) return false;
      }
      return true;
    });
  }, [rows, tab, originFilter, search]);

  function changeStatus(packageId: string, trackingCode: string, status: PackageStatus) {
    startTransition(async () => {
      const res = await bulkUpdatePackageStatus({ ids: [packageId], status });
      if (!res.ok) {
        setToast({ title: "No se pudo cambiar el estado", description: res.error });
        return;
      }
      setToast({
        title: "Estado actualizado",
        description: `El paquete ${trackingCode} pasó a «${PACKAGE_STATUS_LABEL[status]}».`,
      });
      router.refresh();
    });
  }

  function handleDelete(packageId: string, trackingCode: string) {
    if (!window.confirm(`¿Eliminar permanentemente el paquete ${trackingCode}? También se borrarán sus fotos y sub-paquetes.`)) {
      return;
    }
    startTransition(async () => {
      const res = await deletePackage(packageId);
      if (!res.ok) {
        setToast({ title: "No se pudo eliminar", description: res.error });
        return;
      }
      setToast({
        title: "Paquete eliminado",
        description: `Se eliminó el paquete ${res.trackingCode}.`,
      });
      router.refresh();
    });
  }

  function handlePaymentToggle(packageId: string, trackingCode: string, nextStatus: "PAID" | "UNPAID") {
    startTransition(async () => {
      const res = await updatePackagePaymentStatus(packageId, nextStatus);
      if (!res.ok) {
        setToast({ title: "No se pudo actualizar el pago", description: res.error });
        return;
      }
      setToast({
        title: nextStatus === "PAID" ? "Pago confirmado" : "Pago revertido",
        description:
          nextStatus === "PAID"
            ? `El paquete ${trackingCode} quedó marcado como Pagado.`
            : `El paquete ${trackingCode} volvió a Por pagar.`,
      });
      router.refresh();
    });
  }

  function handleSendBillingEmail() {
    startTransition(async () => {
      const res = await sendPackagePaymentReminder({ clientId });
      if (!res.ok) {
        setToast({ title: "No se pudo enviar el aviso", description: res.error });
        return;
      }
      setToast({
        title: "Aviso de cobro enviado",
        description: `Se envió el detalle de ${res.count} paquete(s) y las cuentas de pago a ${res.to}.`,
      });
    });
  }

  const hasUnpaidActive = rows.some((r) => r.status !== "PRE_ALERT" && r.status !== "DELIVERED" && r.paymentStatus !== "PAID");

  // Mensaje de resumen logístico por WhatsApp para enviarle al cliente en 1 clic
  const activeRows = rows.filter((r) => r.status !== "DELIVERED");
  const waSummaryUrl = useMemo(() => {
    if (!clientPhone || activeRows.length === 0) return null;
    const firstName = clientName.split(" ")[0];
    const lines = activeRows.slice(0, 10).map((r) => {
      const st = getPackageStatusLabel(r.status, r.origin, activeOrigins);
      const price = r.quote ? ` · ${r.quote.formattedTotal}` : "";
      return `• Guía …${lastFourTracking(r.trackingCode)} (${r.trackingCode}): ${st}${price}`;
    });
    const msg = [
      `Hola ${firstName} (${clientCode}), este es el resumen actual de tus paquetes:`,
      ...lines,
      ...(stats.hasActiveTotal ? [`Total activo estimado: ${stats.activeTotalFormatted}`] : []),
    ].join("\n");
    return buildWaLink(clientPhone, msg);
  }, [clientPhone, activeRows, clientName, clientCode, activeOrigins, stats.hasActiveTotal, stats.activeTotalFormatted]);

  const tabs: { id: TabFilter; label: string; count: number }[] = [
    { id: "ACTIVE", label: "Activos", count: stats.activePackages },
    { id: "DELIVERED", label: "Entregados", count: stats.deliveredCount },
    { id: "PRE_ALERT", label: "Por recibir", count: stats.preAlertCount },
    { id: "READY_FOR_PICKUP", label: "Listos en Vzla", count: stats.readyForPickupCount },
    { id: "ALL", label: "Todos", count: stats.totalPackages },
  ];

  return (
    <section data-tour="client-logistics" className="space-y-5">
      {/* Cabecera de la sección logística con acciones rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Resumen e historial logístico
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Paquetes activos, historial de envíos entregados, precios cotizados/cobrados y línea de tiempo de cada paquete.
            {stats.lastActivityAt ? ` · Último movimiento: ${stats.lastActivityAt}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnpaidActive ? (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={handleSendBillingEmail}
              className="h-10 rounded-xl border-blue-300 bg-blue-50/70 text-xs font-bold text-blue-800 hover:bg-blue-100"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Enviar aviso de cobro por correo
            </Button>
          ) : null}
          {waSummaryUrl ? (
            <a
              href={waSummaryUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" /> Enviar resumen por WhatsApp
            </a>
          ) : null}
          <Button type="button" onClick={() => setRegisterOpen(true)} className="h-10 rounded-xl text-xs">
            <PackagePlus className="h-4 w-4" /> Registrar paquete
          </Button>
        </div>
      </div>

      {/* 4 tarjetas KPI del cliente */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-brand/30 bg-card/95 shadow-sm">
          <CardContent className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Paquetes activos</p>
              <p className="font-display text-2xl font-extrabold tabular-nums">{stats.activePackages}</p>
              <p className="text-[11px] text-muted-foreground">
                {stats.preAlertCount} por recibir · {stats.inWarehouseCount} bodega · {stats.inTransitCount} tránsito · {stats.readyForPickupCount} listos
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-strong">
              <Boxes className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card className="border-emerald-300/80 bg-emerald-50/40 shadow-sm">
          <CardContent className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-900">Precio actual (activos)</p>
              <p className="font-display text-2xl font-extrabold tabular-nums text-emerald-800">
                {stats.activeTotalFormatted}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {stats.activePendingQuoteCount > 0
                  ? `${stats.activePendingQuoteCount} pendiente(s) de peso/vol.`
                  : "Todos los paquetes recibidos cotizados"}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700">
              <DollarSign className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card className="bg-card/95 shadow-sm">
          <CardContent className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Histórico entregado (cuánto fue)</p>
              <p className="font-display text-2xl font-extrabold tabular-nums text-foreground">
                {stats.deliveredTotalFormatted}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {stats.deliveredCount} {stats.deliveredCount === 1 ? "paquete entregado" : "paquetes entregados"}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card className="bg-card/95 shadow-sm">
          <CardContent className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Total acumulado logística</p>
              <p className="font-display text-2xl font-extrabold tabular-nums text-foreground">
                {stats.lifetimeTotalFormatted}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {stats.totalPackages} envíos totales · {stats.totalWeightKg} kg registrados
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <TrendingUp className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Desglose por bodega/país si el cliente ha movido paquetes */}
      {byOrigin.length > 0 ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {byOrigin.map((o) => (
            <div
              key={o.code}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card/85 px-4 py-3 text-xs shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <OriginBadge origin={o.code} origins={activeOrigins} />
                  <span className="font-mono font-bold text-foreground">{o.clientCode}</span>
                </div>
                <p className="text-muted-foreground">
                  {o.activeCount} activos · {o.deliveredCount} entregados
                  {Number(o.totalWeightKg) > 0 ? ` · ${o.totalWeightKg} kg` : ""}
                  {Number(o.totalVolume) > 0 ? ` · ${o.totalVolume} ${o.unitLabel}` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold text-emerald-800">{o.activeFormatted}</p>
                <p className="font-mono text-[11px] text-muted-foreground">Hist: {o.lifetimeFormatted}</p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Tabla / historial interactivo de paquetes del cliente */}
      <Card className="overflow-hidden rounded-2xl border-border/80 shadow-sm">
        <CardHeader className="space-y-3 border-b bg-muted/25 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Historial de paquetes del cliente</CardTitle>
              <CardDescription>
                Consulta cuánto es o cuánto fue cada envío, sus fotos, sub-paquetes y fechas exactas de movimiento.
              </CardDescription>
            </div>
          </div>

          {/* Pestañas + buscador + filtro por bodega */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        active ? "bg-white/20 text-primary-foreground" : "bg-muted text-foreground"
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar tracking o tienda…"
                  className="h-9 w-48 rounded-lg border border-input bg-card pl-8 pr-3 text-xs outline-none focus:border-brand"
                />
              </div>
              <Select
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value)}
                className="h-9 w-auto min-w-[9.5rem] py-1 text-xs"
                aria-label="Filtrar por bodega"
              >
                <option value="">Todas las bodegas</option>
                {activeOrigins.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              {stats.totalPackages === 0
                ? "Este cliente aún no tiene paquetes registrados. Usa «Registrar paquete» arriba para cargar el primero."
                : "No hay paquetes que coincidan con el filtro seleccionado."}
            </div>
          ) : (
            <ul className="divide-y">
              {filtered.map((r) => {
                const nextStatuses = allowedNextStatuses("ADMIN", r.status);
                const thumb = r.photoUrl ?? r.pieces[0]?.images[0]?.url ?? null;
                const isDelivered = r.status === "DELIVERED";

                return (
                  <li key={r.id} className="space-y-3 p-4 transition-colors hover:bg-muted/25 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      {/* Izquierda: foto + guía + descripción + sub-paquetes */}
                      <div className="flex min-w-0 items-start gap-3">
                        {thumb ? (
                          <a
                            href={thumb}
                            target="_blank"
                            rel="noreferrer"
                            title="Ver foto en grande"
                            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-muted shadow-sm"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={thumb} alt={`Paquete ${r.trackingCode}`} className="h-full w-full object-cover" />
                            {r.pieces.length > 1 ? (
                              <span className="absolute bottom-0 right-0 rounded-tl bg-black/75 px-1 font-mono text-[9px] font-bold text-white">
                                +{r.pieces.length - 1}
                              </span>
                            ) : null}
                          </a>
                        ) : null}

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-sm font-bold">{r.trackingCode}</span>
                            <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                              …{lastFourTracking(r.trackingCode)}
                            </span>
                            <OriginBadge origin={r.origin} origins={activeOrigins} />
                            <PackageStatusBadge status={r.status} origin={r.origin} />
                            {r.deliveryMethod ? (
                              <span
                                title={[r.deliveryAddress, r.deliveryNotes].filter(Boolean).join(" · ") || undefined}
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${DELIVERY_METHOD_STYLE[r.deliveryMethod]}`}
                              >
                                {DELIVERY_METHOD_LABEL[r.deliveryMethod]}
                                {r.deliveryAgency ? ` · ${r.deliveryAgency}` : ""}
                              </span>
                            ) : null}
                            {r.deliveryStatus ? (
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${DELIVERY_STATUS_STYLE[r.deliveryStatus]}`}>
                                {DELIVERY_STATUS_LABEL[r.deliveryStatus]}
                              </span>
                            ) : null}
                          </div>

                          <p className="text-xs text-muted-foreground">
                            {r.packageCount > 1 ? `${r.packageCount} paquetes` : "1 paquete"}
                            {r.store ? ` · ${r.store}` : ""}
                            {r.description ? ` · ${r.description}` : ""}
                            {` · ${SHIPMENT_LABEL[r.shipmentType]}`}
                            {r.lotNumber ? ` · Lote ${r.lotNumber}` : ""}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {r.receivedAt ? `Recibido: ${r.receivedAt}` : `Creado: ${r.createdAt}`}
                            </span>
                            {r.deliveredAt ? (
                              <span className="font-medium text-emerald-700">Entregado: {r.deliveredAt}</span>
                            ) : r.estimatedArrival ? (
                              <span>Est. llegada: {r.estimatedArrival}</span>
                            ) : null}
                            {r.orderId && r.orderNumber ? (
                              <Link
                                href={`/admin/orders/${r.orderId}`}
                                className="rounded-full border border-brand/40 bg-accent/60 px-2 py-0.5 font-medium text-foreground hover:bg-accent"
                              >
                                Orden #{r.orderNumber}
                              </Link>
                            ) : null}
                          </div>

                          {r.pieces.length > 0 ? (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {r.pieces.map((pc) => (
                                <span
                                  key={pc.id}
                                  title={`Sub-paquete: ${pc.trackingCode}`}
                                  className="inline-flex items-center gap-1 rounded border border-brand/30 bg-accent/50 px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                                >
                                  …{lastFourTracking(pc.trackingCode)} ({pc.images.length}📷)
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Derecha: Peso / Volumen + Precio (cuánto es / cuánto fue) */}
                      <div className="rounded-xl border bg-background px-3.5 py-2.5 text-right shadow-sm">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {isDelivered ? "Precio cobrado / fue" : "Precio cotizado / es"}
                        </p>
                        {r.quote ? (
                          <>
                            <p className="font-display text-lg font-extrabold tabular-nums text-emerald-800">
                              {r.quote.formattedTotal}
                              {r.quote.isPreferential ? (
                                <span className="ml-1.5 rounded bg-amber-200 px-1 py-0.5 font-sans text-[9px] font-bold text-amber-950">
                                  PREF
                                </span>
                              ) : null}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {r.quote.quantity} {r.quote.unitLabel} × {r.quote.sign}
                              {r.quote.ratePerUnit}/{r.quote.unitLabel}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs font-medium text-muted-foreground">
                            {r.weightKg ? `${r.weightKg} kg · Sin tarifa` : "Sin peso / volumen"}
                          </p>
                        )}
                        {r.dims ? <p className="text-[11px] text-muted-foreground">{r.dims} cm</p> : null}
                        {r.status !== "PRE_ALERT" ? (
                          <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5 border-t pt-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PACKAGE_PAYMENT_STYLE[r.paymentStatus]}`}
                              title={r.paidAt ? `Pagado el ${r.paidAt}` : r.paymentProofNote ?? undefined}
                            >
                              {r.paymentStatus === "PAID" ? <CheckCircle2 className="h-2.5 w-2.5" /> : null}
                              {PACKAGE_PAYMENT_LABEL[r.paymentStatus]}
                            </span>
                            {r.paymentProofUrl ? (
                              <a
                                href={r.paymentProofUrl}
                                target="_blank"
                                rel="noreferrer"
                                title={r.paymentProofNote ? `Comprobante: ${r.paymentProofNote}` : "Ver comprobante"}
                                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:underline"
                              >
                                <FileCheck2 className="h-3 w-3" /> Recibo
                              </a>
                            ) : null}
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                handlePaymentToggle(
                                  r.id,
                                  r.trackingCode,
                                  r.paymentStatus === "PAID" ? "UNPAID" : "PAID",
                                )
                              }
                              className="text-[11px] font-semibold text-primary underline decoration-dotted hover:text-brand-strong disabled:opacity-50"
                            >
                              {r.paymentStatus === "PAID"
                                ? "Desmarcar"
                                : r.paymentStatus === "PROOF_SENT"
                                  ? "Aprobar pago"
                                  : "Marcar pagado"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Acciones y desplegable de movimientos del paquete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <details className="text-xs">
                        <summary className="inline-flex cursor-pointer items-center gap-1 font-medium text-muted-foreground hover:text-foreground">
                          <History className="h-3.5 w-3.5" />
                          Ver movimientos ({r.movements.length})
                          {r.notes ? " · Con nota interna" : ""}
                        </summary>
                        <div className="mt-2 space-y-2 rounded-xl border bg-muted/30 p-3">
                          {r.notes ? (
                            <p className="rounded-lg border bg-card px-2.5 py-1.5 text-xs">
                              <strong>Nota de bodega:</strong> {r.notes}
                            </p>
                          ) : null}
                          <ol className="space-y-1.5 border-l-2 border-brand/40 pl-3">
                            {r.movements.map((m) => (
                              <li key={m.id} className="text-xs">
                                <span className="font-semibold text-foreground">
                                  {getPackageStatusLabel(m.toStatus, r.origin, activeOrigins)}
                                </span>{" "}
                                <span className="text-muted-foreground">· {m.createdAt}</span>
                                {m.changedBy ? <span className="text-muted-foreground"> · por {m.changedBy}</span> : null}
                                {m.note ? <span className="block text-muted-foreground">{m.note}</span> : null}
                              </li>
                            ))}
                          </ol>
                        </div>
                      </details>

                      <div className="flex flex-wrap items-center gap-2">
                        {r.status === "PRE_ALERT" ? (
                          <PackageReceiveButton
                            row={r}
                            origins={activeOrigins}
                            onReceived={(code) =>
                              setToast({
                                title: "Pre-alerta recibida",
                                description: `El paquete ${code} pasó a bodega.`,
                              })
                            }
                          />
                        ) : null}
                        <PackageEditButton
                          row={r}
                          origins={activeOrigins}
                          onSaved={(code) =>
                            setToast({
                              title: "Paquete actualizado",
                              description: `Se guardaron los cambios de ${code}.`,
                            })
                          }
                        />
                        <PackagePiecesButton
                          row={r}
                          onChanged={(description) =>
                            setToast({
                              title: "Sub-paquetes actualizados",
                              description,
                            })
                          }
                        />
                        <Link
                          href={`/bodega/etiqueta/${r.id}`}
                          target="_blank"
                          title={`Imprimir etiqueta de ${r.trackingCode}`}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          <Printer className="h-3.5 w-3.5" /> Etiqueta
                        </Link>
                        {r.status !== "PRE_ALERT" ? (
                          <PackageDeliveryButton
                            row={r}
                            onSaved={(description) =>
                              setToast({
                                title: "Retiro / entrega actualizado",
                                description,
                              })
                            }
                          />
                        ) : null}
                        {nextStatuses.length > 0 ? (
                          <Select
                            aria-label={`Cambiar estado de ${r.trackingCode}`}
                            className="h-9 w-auto min-w-[12.5rem] py-1 pl-2.5 pr-8 text-xs"
                            value=""
                            disabled={pending}
                            onChange={(e) =>
                              e.target.value && changeStatus(r.id, r.trackingCode, e.target.value as PackageStatus)
                            }
                          >
                            <option value="">{pending ? "Actualizando…" : "Mover estado a…"}</option>
                            {nextStatuses.map((s) => (
                              <option key={s} value={s}>
                                {getPackageStatusLabel(s, r.origin, activeOrigins)}
                              </option>
                            ))}
                          </Select>
                        ) : null}
                        {r.notifyUrl && r.status === "READY_FOR_PICKUP" ? (
                          <a
                            href={r.notifyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 underline"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> Avisar retiro
                          </a>
                        ) : null}
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleDelete(r.id, r.trackingCode)}
                          title={`Eliminar paquete ${r.trackingCode}`}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-destructive/30 bg-card px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Eliminar
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Modal para registrar un paquete directo desde la ficha del cliente */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title={`Registrar paquete para ${clientName}`}
        description={`Código ${clientCode} · El cliente verá el aviso y su cotización en el portal de inmediato.`}
      >
        <PackageForm
          clientId={clientId}
          defaultOrigin={defaultOrigin}
          origins={activeOrigins}
        />
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </section>
  );
}
