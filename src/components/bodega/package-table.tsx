"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Trash2 } from "lucide-react";
import type { PackageStatus, Role } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageEditButton } from "@/components/bodega/package-edit-dialog";
import { PackagePiecesButton } from "@/components/bodega/package-pieces-dialog";
import { PackageReceiveButton } from "@/components/bodega/package-receive-dialog";
import type { PackageRow } from "@/components/bodega/package-row";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import { bulkUpdatePackageStatus, deletePackage, reassignPackage } from "@/actions/warehouse";
import { DEFAULT_ORIGINS, PACKAGE_STATUS_LABEL, SHIPMENT_LABEL, type OriginOption } from "@/lib/constants";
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
      const summary = `${res.updated} paquete(s) pasaron a «${PACKAGE_STATUS_LABEL[status]}»${skipped}`;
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
              <th className="w-10 px-3.5 py-3.5">
                <input type="checkbox" aria-label="Seleccionar todos" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))} />
              </th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Guía</th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Cliente</th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Origen y envío</th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Peso / medidas</th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Recibido</th>
              <th className="whitespace-nowrap px-3.5 py-3.5 font-semibold">Estado</th>
              <th className="px-3.5 py-3.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">No hay paquetes con estos filtros.</td></tr> : null}
            {rows.map((r) => {
              const next = allowedNextStatuses(role, r.status);
              return (
                <tr key={r.id} className="align-top hover:bg-muted/40">
                  <td className="px-3 py-3"><input type="checkbox" aria-label={`Seleccionar ${r.trackingCode}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td>
                  <td className="px-3.5 py-3.5">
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
                          <span className="font-mono text-xs">{r.trackingCode}</span>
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
                  <td className="whitespace-nowrap px-3.5 py-3.5"><span className="font-mono text-xs">{r.clientCode}</span><br />{r.clientName}</td>
                  <td className="whitespace-nowrap px-3.5 py-3.5">
                    <OriginBadge origin={r.origin} origins={origins} />
                    <span className="mt-1 block">{SHIPMENT_LABEL[r.shipmentType]}</span>
                    {r.estimatedArrival ? <span className="block text-xs text-muted-foreground">Est. {r.estimatedArrival}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3.5">
                    {r.weightKg || r.quote ? (
                      <>
                        {r.weightKg ? <span>{r.weightKg} kg</span> : null}
                        {r.quote && r.quote.rateUnit !== "KG" ? (
                          <span className="block font-mono text-xs text-foreground">
                            {r.quote.quantity} {r.quote.unitLabel}
                          </span>
                        ) : null}
                        <span className="block text-xs text-muted-foreground">{r.dims ? `${r.dims} cm` : "sin medidas"}</span>
                        {r.quote ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
                            ${r.quote.totalUsd}
                            {r.quote.rateCurrency === "EUR" ? ` (€${r.quote.sourceTotal})` : ""}
                            {r.quote.isPreferential ? (
                              <span title={`Tarifa preferencial: ${r.quote.sign}${r.quote.ratePerUnit}/${r.quote.unitLabel}`} className="rounded bg-amber-200 px-1 font-sans text-[9px] font-bold text-amber-950">
                                PREF
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">{r.dims ? `${r.dims} cm` : "Sin peso / vol."}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3.5">{r.receivedAt ?? <span className="text-xs text-muted-foreground">Aún no llega</span>}</td>
                  <td className="whitespace-nowrap px-3.5 py-3.5"><PackageStatusBadge status={r.status} origin={r.origin} /></td>
                  <td className="px-3.5 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      {r.status === "PRE_ALERT" ? (
                        <PackageReceiveButton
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
                        row={r}
                        onChanged={(description) =>
                          setToast({
                            title: "Paquetes actualizados",
                            description,
                          })
                        }
                      />
                      {next.length > 0 ? (
                        <Select
                          aria-label={`Cambiar estado de ${r.trackingCode}`}
                          className="h-9 w-auto min-w-[14.5rem] shrink-0 py-1 pl-3 pr-9 text-sm leading-5"
                          value=""
                          disabled={pending}
                          onChange={(e) => e.target.value && apply([r.id], e.target.value as PackageStatus)}
                        >
                          <option value="">Mover a…</option>
                          {next.map((s) => <option key={s} value={s}>{getPackageStatusLabel(s, r.origin)}</option>)}
                        </Select>
                      ) : null}
                      {canReassign ? (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground">Reasignar</summary>
                          <div className="mt-2 w-64">
                            <ActionForm
                              action={reassignPackage.bind(null, r.id)}
                              submitLabel="Mover"
                              buttonVariant="outline"
                              buttonClassName="h-9 text-sm"
                              onSuccess={() =>
                                setToast({
                                  title: "Paquete reasignado",
                                  description: `El paquete ${r.trackingCode} fue movido al nuevo cliente.`,
                                })
                              }
                            >
                              <Input name="clientCode" placeholder="Código del cliente" className="h-9 text-sm" required />
                              {r.orderId ? <p className="text-xs text-muted-foreground">Se desvinculará de la orden #{r.orderNumber}.</p> : null}
                            </ActionForm>
                          </div>
                        </details>
                      ) : null}
                      {r.notifyUrl && r.status === "READY_FOR_PICKUP" ? (
                        <a href={r.notifyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-emerald-700 underline">
                          <MessageCircle className="h-3.5 w-3.5" /> Avisar
                        </a>
                      ) : null}
                      {role === "ADMIN" ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleDelete(r.id, r.trackingCode)}
                          title={`Eliminar paquete ${r.trackingCode}`}
                          aria-label={`Eliminar paquete ${r.trackingCode}`}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-destructive/30 bg-card px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Eliminar
                        </button>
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
