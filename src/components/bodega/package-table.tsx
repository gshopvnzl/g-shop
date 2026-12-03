"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileCheck2, Loader2, Mail, MessageCircle, Printer, Trash2 } from "lucide-react";
import type { PackageStatus, Role } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageDeliveryButton } from "@/components/bodega/package-delivery-dialog";
import { PackageEditButton } from "@/components/bodega/package-edit-dialog";
import { PackagePiecesButton } from "@/components/bodega/package-pieces-dialog";
import { PackageReceiveButton } from "@/components/bodega/package-receive-dialog";
import type { PackageRow } from "@/components/bodega/package-row";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import { bulkUpdatePackageStatus, deletePackage, reassignPackage, sendPackagePaymentReminder, updatePackagePaymentStatus } from "@/actions/warehouse";
import {
  DEFAULT_ORIGINS,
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

export type { PackageRow } from "@/components/bodega/package-row";

export function PackageTable({
  rows,
  role,
  canReassign = false,
  origins = DEFAULT_ORIGINS,
}: {
  rows: PackageRow[];
  role: Role;
  canReassign?: boolean;
  origins?: OriginOption[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<PackageStatus | "">("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const allSelected = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  function apply(ids: string[], status: PackageStatus) {
    setMsg(null);
    start(async () => {
      const res = await bulkUpdatePackageStatus({ ids, status });
      if (!res.ok) return setMsg({ type: "error", text: res.error });
      const skipped = res.skipped.length ? ` · Omitidos: ${res.skipped.map((s) => `${s.trackingCode} (${s.reason})`).join("; ")}` : "";
      const emailNote =
        res.emailInfo.sent > 0
          ? ` · ✉️ ${res.emailInfo.sent} correo(s) enviado(s)`
          : res.emailInfo.failed > 0 && res.emailInfo.lastError
            ? ` · ⚠️ Correo no enviado (${res.emailInfo.lastError})`
            : res.emailInfo.skippedNoEmail > 0
              ? " · Sin correo registrado en el cliente"
              : "";
      const summary = `${res.updated} paquete(s) pasaron a «${PACKAGE_STATUS_LABEL[status]}»${skipped}${emailNote}`;
      setMsg({ type: res.updated > 0 ? "ok" : "error", text: summary });
      if (res.updated > 0) {
        setToast({ title: "Estado actualizado", description: summary });
      }
      setSelected(new Set());
      setTarget("");
      router.refresh();
    });
  }

  function handleDelete(id: string, trackingCode: string) {
    if (!window.confirm(`¿Eliminar permanentemente el paquete ${trackingCode}? También se borrarán sus fotos y sub-paquetes.`)) {
      return;
    }
    setMsg(null);
    start(async () => {
      const res = await deletePackage(id);
      if (!res.ok) return setMsg({ type: "error", text: res.error });
      setToast({
        title: "Paquete eliminado",
        description: `Se eliminó el paquete ${res.trackingCode}.`,
      });
      setSelected((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
      router.refresh();
    });
  }

  function handlePaymentToggle(id: string, trackingCode: string, nextStatus: "PAID" | "UNPAID") {
    setMsg(null);
    start(async () => {
      const res = await updatePackagePaymentStatus(id, nextStatus);
      if (!res.ok) return setMsg({ type: "error", text: res.error });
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

  function handleSendReminder(id: string) {
    setMsg(null);
    start(async () => {
      const res = await sendPackagePaymentReminder({ packageId: id });
      if (!res.ok) return setMsg({ type: "error", text: res.error });
      setToast({
        title: "Aviso de cobro enviado",
        description: `Se envió el correo con monto y cuentas de pago a ${res.to}.`,
      });
    });
  }

  // Estados que se pueden aplicar a TODA la selección (intersección). En lote el texto es neutro porque los orígenes pueden mezclarse.
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const common = selectedRows.length
    ? selectedRows.map((r) => allowedNextStatuses(role, r.status)).reduce((a, b) => a.filter((s) => b.includes(s)))
    : [];

  return (
    <div data-tour="pkg-table" className="space-y-3">
      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-3">
          <span className="text-sm font-medium">{selected.size} seleccionado(s)</span>
          <Select value={target} onChange={(e) => setTarget(e.target.value as PackageStatus)} className="w-full sm:w-auto sm:min-w-[16rem]" aria-label="Nuevo estado">
            <option value="">Cambiar estado a…</option>
            {common.map((s) => <option key={s} value={s}>{PACKAGE_STATUS_LABEL[s]}</option>)}
          </Select>
          <Button type="button" disabled={!target || pending} onClick={() => target && apply([...selected], target)}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Aplicar
          </Button>
          <Button type="button" variant="ghost" onClick={() => setSelected(new Set())}>Limpiar</Button>
          {common.length === 0 ? <span className="text-xs text-muted-foreground">Los paquetes elegidos no comparten un cambio de estado posible.</span> : null}
        </div>
      ) : null}
      {msg ? (
        <p role={msg.type === "error" ? "alert" : "status"} className={msg.type === "error" ? "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" : "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"}>
          {msg.text}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="w-9 px-3 py-3">
                <input type="checkbox" aria-label="Seleccionar todos" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))} />
              </th>
              <th className="px-3 py-3 font-semibold">Guía y paquete</th>
              <th className="whitespace-nowrap px-3 py-3 font-semibold">Cliente</th>
              <th className="whitespace-nowrap px-3 py-3 font-semibold">Origen / peso</th>
              <th className="whitespace-nowrap px-3 py-3 font-semibold">Estado</th>
              <th className="w-[235px] px-3 py-3 text-right font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No hay paquetes con estos filtros.</td></tr> : null}
            {rows.map((r) => {
              const next = allowedNextStatuses(role, r.status);
              return (
                <tr key={r.id} className="align-top hover:bg-muted/40">
                  <td className="px-3 py-3"><input type="checkbox" aria-label={`Seleccionar ${r.trackingCode}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td>
                  <td className="px-3 py-3">
                    <div className="flex items-start gap-2.5">
                      {r.photoUrl || r.pieces[0]?.images[0]?.url ? (
                        <a
                          href={r.photoUrl ?? r.pieces[0].images[0].url}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver foto del paquete"
                          className="relative shrink-0 overflow-hidden rounded-lg border bg-muted"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={r.photoUrl ?? r.pieces[0].images[0].url}
                            alt={`Foto ${lastFourTracking(r.trackingCode)}`}
                            className="h-11 w-11 object-cover"
                          />
                          {r.pieces.length > 1 ? (
                            <span className="absolute bottom-0 right-0 rounded-tl bg-black/75 px-1 font-mono text-[9px] font-bold text-white">
                              +{r.pieces.length - 1}
                            </span>
                          ) : null}
                        </a>
                      ) : null}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-medium break-all">{r.trackingCode}</span>
                          <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                            …{lastFourTracking(r.trackingCode)}
                          </span>
                        </div>
                        <span className="block text-xs text-muted-foreground">
                          {r.packageCount > 1 ? `${r.packageCount} paquetes` : "1 paquete"}
                          {r.store ? ` · ${r.store}` : ""}
                        </span>
                        {r.pieces.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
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
                        {r.description ? <span className="block text-xs text-muted-foreground">{r.description}</span> : null}
                        {r.lotNumber ? <span className="block text-xs text-muted-foreground">Lote {r.lotNumber}</span> : null}
                        {r.orderId && r.orderNumber ? (
                          role === "ADMIN" ? (
                            <Link href={`/admin/orders/${r.orderId}`} className="mt-1 inline-block rounded-full border border-brand/40 bg-accent/60 px-2 py-0.5 text-xs font-medium hover:bg-accent">Orden #{r.orderNumber}</Link>
                          ) : (
                            <span className="mt-1 inline-block rounded-full border border-brand/40 bg-accent/60 px-2 py-0.5 text-xs font-medium">Orden #{r.orderNumber}</span>
                          )
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-block whitespace-nowrap font-mono text-xs font-semibold text-foreground">{r.clientCode}</span>
                    {role === "ADMIN" ? (
                      <Link href={`/admin/clients/${r.clientId}`} className="block text-sm font-medium hover:text-brand-strong hover:underline">
                        {r.clientName}
                      </Link>
                    ) : (
                      <span className="block text-sm">{r.clientName}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="space-y-1">
                      <OriginBadge origin={r.origin} origins={origins} />
                      <div className="text-xs text-foreground">
                        <span>{SHIPMENT_LABEL[r.shipmentType]}</span>
                        {r.weightKg ? <span> · <strong>{r.weightKg} kg</strong></span> : null}
                        {r.quote && r.quote.rateUnit !== "KG" ? (
                          <span className="font-mono"> · {r.quote.quantity} {r.quote.unitLabel}</span>
                        ) : null}
                      </div>
                      {r.dims ? <span className="block text-[11px] text-muted-foreground">{r.dims} cm</span> : null}
                      {r.quote ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
                          {r.quote.formattedTotal}
                          {r.quote.isPreferential ? (
                            <span title={`Tarifa preferencial: ${r.quote.sign}${r.quote.ratePerUnit}/${r.quote.unitLabel}`} className="rounded bg-amber-200 px-1 font-sans text-[9px] font-bold text-amber-950">
                              PREF
                            </span>
                          ) : null}
                        </span>
                      ) : !r.weightKg ? (
                        <span className="block text-[11px] text-muted-foreground">Sin peso / vol.</span>
                      ) : null}
                      {r.status !== "PRE_ALERT" ? (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${PACKAGE_PAYMENT_STYLE[r.paymentStatus]}`}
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
                              title={r.paymentProofNote ? `Comprobante: ${r.paymentProofNote}` : "Ver comprobante de pago"}
                              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-blue-700 hover:underline"
                            >
                              <FileCheck2 className="h-3 w-3" /> Recibo
                            </a>
                          ) : null}
                          {role === "ADMIN" ? (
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
                              className="text-[10px] font-semibold text-primary underline decoration-dotted hover:text-brand-strong disabled:opacity-50"
                            >
                              {r.paymentStatus === "PAID"
                                ? "Desmarcar"
                                : r.paymentStatus === "PROOF_SENT"
                                  ? "Aprobar pago"
                                  : "Marcar pagado"}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="space-y-1">
                      <PackageStatusBadge status={r.status} origin={r.origin} />
                      <span className="block text-xs text-muted-foreground">
                        {r.receivedAt ? `Recibido: ${r.receivedAt}` : "Aún no llega"}
                      </span>
                      {r.estimatedArrival ? (
                        <span className="block text-[11px] text-muted-foreground">Est. {r.estimatedArrival}</span>
                      ) : null}
                      {r.deliveryMethod ? (
                        <div
                          className="flex flex-wrap items-center gap-1 pt-0.5"
                          title={[r.deliveryAddress, r.deliveryNotes].filter(Boolean).join(" · ") || undefined}
                        >
                          <span className={`inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${DELIVERY_METHOD_STYLE[r.deliveryMethod]}`}>
                            {DELIVERY_METHOD_LABEL[r.deliveryMethod]}
                            {r.deliveryAgency ? ` · ${r.deliveryAgency}` : ""}
                          </span>
                          {r.deliveryStatus ? (
                            <span className={`inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${DELIVERY_STATUS_STYLE[r.deliveryStatus]}`}>
                              {DELIVERY_STATUS_LABEL[r.deliveryStatus]}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </td>
                  <td className="w-[235px] px-3 py-3">
                    <div className="flex flex-col items-end gap-1.5">
                      {/* Fila 1: botones de acción compactos sin desbordar */}
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {r.status === "PRE_ALERT" ? (
                          <PackageReceiveButton
                            compact
                            row={r}
                            origins={origins}
                            onReceived={(code) =>
                              setToast({
                                title: "Paquete recibido en bodega",
                                description: `La pre-alerta ${code} pasó a «${getPackageStatusLabel("RECEIVED_AT_WAREHOUSE", r.origin, origins)}».`,
                              })
                            }
                          />
                        ) : null}
                        <PackageEditButton
                          compact
                          row={r}
                          origins={origins}
                          onSaved={(code) =>
                            setToast({
                              title: "Cambios guardados",
                              description: `Se actualizaron los datos del paquete ${code}.`,
                            })
                          }
                        />
                        <PackagePiecesButton
                          compact
                          row={r}
                          onChanged={(description) =>
                            setToast({
                              title: "Paquetes actualizados",
                              description,
                            })
                          }
                        />
                        <Link
                          href={`/bodega/etiqueta/${r.id}`}
                          target="_blank"
                          title={`Imprimir etiqueta de ${r.trackingCode}`}
                          aria-label={`Imprimir etiqueta de ${r.trackingCode}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-input bg-card text-foreground transition-colors hover:bg-muted"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Link>
                        {role === "ADMIN" && r.status !== "PRE_ALERT" ? (
                          <PackageDeliveryButton
                            compact
                            row={r}
                            onSaved={(description) =>
                              setToast({
                                title: "Retiro / entrega actualizado",
                                description,
                              })
                            }
                          />
                        ) : null}
                        {role === "ADMIN" ? (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => handleDelete(r.id, r.trackingCode)}
                            title={`Eliminar paquete ${r.trackingCode}`}
                            aria-label={`Eliminar paquete ${r.trackingCode}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-destructive/30 bg-card text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>

                      {/* Fila 2: selector de estado alineado */}
                      {next.length > 0 ? (
                        <Select
                          aria-label={`Cambiar estado de ${r.trackingCode}`}
                          className="h-8 w-full min-w-[12.5rem] py-0.5 pl-2.5 pr-8 text-xs leading-5"
                          value=""
                          disabled={pending}
                          onChange={(e) => e.target.value && apply([r.id], e.target.value as PackageStatus)}
                        >
                          <option value="">Mover estado a…</option>
                          {next.map((s) => <option key={s} value={s}>{getPackageStatusLabel(s, r.origin)}</option>)}
                        </Select>
                      ) : null}

                      {/* Fila 3: opciones secundarias discretas */}
                      {canReassign ||
                      (r.notifyUrl && r.status === "READY_FOR_PICKUP") ||
                      (role === "ADMIN" && r.status !== "PRE_ALERT" && r.paymentStatus !== "PAID") ? (
                        <div className="flex flex-wrap items-center justify-end gap-3 text-xs">
                          {role === "ADMIN" && r.status !== "PRE_ALERT" && r.paymentStatus !== "PAID" ? (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => handleSendReminder(r.id)}
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline disabled:opacity-50"
                            >
                              <Mail className="h-3.5 w-3.5" /> Cobrar por correo
                            </button>
                          ) : null}
                          {r.notifyUrl && r.status === "READY_FOR_PICKUP" ? (
                            <a href={r.notifyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline">
                              <MessageCircle className="h-3.5 w-3.5" /> Avisar retiro
                            </a>
                          ) : null}
                          {canReassign ? (
                            <details className="text-right">
                              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Reasignar</summary>
                              <div className="mt-1.5 w-52 text-left">
                                <ActionForm
                                  action={reassignPackage.bind(null, r.id)}
                                  submitLabel="Mover"
                                  buttonVariant="outline"
                                  buttonClassName="h-8 text-xs"
                                  onSuccess={() =>
                                    setToast({
                                      title: "Paquete reasignado",
                                      description: `El paquete ${r.trackingCode} fue movido al nuevo cliente.`,
                                    })
                                  }
                                >
                                  <Input name="clientCode" placeholder="Código del cliente" className="h-8 text-xs" required />
                                  {r.orderId ? <p className="text-[11px] text-muted-foreground">Se desvinculará de la orden #{r.orderNumber}.</p> : null}
                                </ActionForm>
                              </div>
                            </details>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
