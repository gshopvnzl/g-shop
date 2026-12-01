"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, MapPin, Store, Truck } from "lucide-react";
import { requestPackageDelivery } from "@/actions/client-portal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  DELIVERY_METHOD_LABEL,
  DELIVERY_METHOD_STYLE,
  DELIVERY_STATUS_LABEL,
  DELIVERY_STATUS_STYLE,
  NATIONAL_CARRIERS,
  type DeliveryMethod,
  type DeliveryRequestStatus,
} from "@/lib/constants";
import { lastFourTracking } from "@/lib/package-labels";

export type PortalDeliveryItem = {
  id: string;
  trackingCode: string;
  status: string;
  deliveryMethod: DeliveryMethod | null;
  deliveryStatus: DeliveryRequestStatus | null;
  deliveryAgency: string | null;
  deliveryAddress: string | null;
  deliveryNotes: string | null;
};

const OPTIONS: {
  method: DeliveryMethod;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}[] = [
  {
    method: "PICKUP",
    title: "Retiro en almacén",
    desc: "Paso a buscarlo personalmente en tu oficina o almacén.",
    icon: Store,
    tone: "bg-sky-100 text-sky-700",
  },
  {
    method: "DELIVERY",
    title: "Delivery en destino",
    desc: "Envíamelo por delivery a mi dirección en la ciudad.",
    icon: MapPin,
    tone: "bg-violet-100 text-violet-700",
  },
  {
    method: "NATIONAL_SHIPPING",
    title: "Envío nacional",
    desc: "Despacho a otra ciudad por MRW, Zoom, Tealca o Domesa.",
    icon: Truck,
    tone: "bg-amber-100 text-amber-800",
  },
];

export function PortalDeliveryBanner({
  items,
  defaultAddress,
}: {
  items: PortalDeliveryItem[];
  defaultAddress: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<DeliveryMethod>("PICKUP");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [agency, setAgency] = useState<string>("MRW");
  const [address, setAddress] = useState<string>(defaultAddress);
  const [notes, setNotes] = useState<string>("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (items.length === 0) return null;

  const readyCount = items.filter((it) => it.status === "READY_FOR_PICKUP").length;
  const configuredItems = items.filter((it) => it.deliveryMethod !== null);

  function openModal(chosen: DeliveryMethod) {
    setMethod(chosen);
    setError(null);
    setDoneMsg(null);
    // Por defecto selecciona los paquetes que aún no tienen opción confirmada/completada (o todos si ya tienen)
    const unconfirmed = items.filter((i) => i.deliveryStatus !== "CONFIRMED" && i.deliveryStatus !== "COMPLETED").map((i) => i.id);
    setSelectedIds(unconfirmed.length > 0 ? unconfirmed : items.map((i) => i.id));
    setAddress(defaultAddress);
    setNotes("");
    setOpen(true);
  }

  function toggleId(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleSubmit() {
    if (selectedIds.length === 0) {
      setError("Selecciona al menos un paquete.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await requestPackageDelivery({
        packageIds: selectedIds,
        method,
        agency: method === "NATIONAL_SHIPPING" ? agency : undefined,
        address: method === "PICKUP" ? undefined : address.trim(),
        notes: notes.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDoneMsg(
        `¡Solicitud registrada para ${res.count} paquete(s) (${DELIVERY_METHOD_LABEL[res.method]})! Te avisaremos por correo apenas quede confirmada.`,
      );
      router.refresh();
    });
  }

  return (
    <section
      data-tour="c-delivery-option"
      role="region"
      aria-label="Opciones de retiro y entrega"
      className="relative overflow-hidden rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/70 via-card to-sky-50/50 p-5 shadow-sm sm:p-6"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
              <Truck className="h-3.5 w-3.5" />
              {readyCount > 0
                ? `${readyCount} paquete(s) listo(s) en destino · Elige tu retiro`
                : "Coordina cómo quieres recibir tus paquetes"}
            </span>
            <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              ¿Cómo deseas retirar o recibir tu envío?
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Elige si prefieres <strong>retirarlo en almacén</strong>, pedir <strong>delivery en destino</strong> o coordinar un <strong>envío nacional</strong>.
            </p>
          </div>
        </div>

        {/* 3 tarjetas clicables de opción de retiro */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.method}
                type="button"
                onClick={() => openModal(opt.method)}
                className="group flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3.5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${opt.tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground group-hover:text-indigo-700">{opt.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Resumen de opciones ya seleccionadas */}
        {configuredItems.length > 0 ? (
          <div className="rounded-xl border bg-card/85 p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Tus solicitudes de retiro / entrega
            </p>
            <ul className="divide-y text-xs">
              {configuredItems.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                      …{lastFourTracking(it.trackingCode)}
                    </span>
                    <span className="font-mono font-semibold">{it.trackingCode}</span>
                    {it.deliveryMethod ? (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${DELIVERY_METHOD_STYLE[it.deliveryMethod]}`}>
                        {DELIVERY_METHOD_LABEL[it.deliveryMethod]}
                        {it.deliveryAgency ? ` · ${it.deliveryAgency}` : ""}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {it.deliveryStatus ? (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${DELIVERY_STATUS_STYLE[it.deliveryStatus]}`}>
                        {DELIVERY_STATUS_LABEL[it.deliveryStatus]}
                      </span>
                    ) : null}
                    {it.deliveryNotes ? <span className="text-muted-foreground">{it.deliveryNotes}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Coordinar: ${DELIVERY_METHOD_LABEL[method]}`}
        description="Selecciona tus paquetes y confirma los datos para que nuestro equipo prepare tu entrega."
      >
        <div className="space-y-4">
          {/* Selector rápido por si el cliente quiere cambiar entre las 3 opciones dentro del modal */}
          <div className="grid grid-cols-3 gap-1.5">
            {OPTIONS.map((opt) => (
              <button
                key={opt.method}
                type="button"
                onClick={() => setMethod(opt.method)}
                className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                  method === opt.method
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {opt.title}
              </button>
            ))}
          </div>

          {/* Selección de paquetes */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Paquetes incluidos ({selectedIds.length}/{items.length})
            </p>
            <ul className="max-h-36 divide-y overflow-y-auto rounded-xl border bg-muted/20 px-3 py-1 text-xs">
              {items.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-2 py-1.5">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(it.id)}
                      onChange={() => toggleId(it.id)}
                    />
                    <span className="font-mono font-semibold">{it.trackingCode}</span>
                    <span className="text-muted-foreground">(…{lastFourTracking(it.trackingCode)})</span>
                  </label>
                  {it.deliveryMethod ? (
                    <span className="text-[10px] text-muted-foreground">{DELIVERY_METHOD_LABEL[it.deliveryMethod]}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          {method === "NATIONAL_SHIPPING" ? (
            <Field label="Agencia de envío nacional *">
              <Select value={agency} onChange={(e) => setAgency(e.target.value)} required>
                {NATIONAL_CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          {method !== "PICKUP" ? (
            <Field
              label={method === "NATIONAL_SHIPPING" ? "Ciudad y oficina/agencia de destino *" : "Dirección exacta para el delivery *"}
              hint={
                method === "NATIONAL_SHIPPING"
                  ? "Ej: Oficina MRW Valencia Centro, Av. Bolívar (o tu dirección si es a domicilio)."
                  : "Indica urbanización, calle, casa/edificio y punto de referencia."
              }
            >
              <Textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Escribe la dirección o sucursal…"
                maxLength={300}
                required
              />
            </Field>
          ) : (
            <p className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-900">
              Al confirmar, te avisaremos por correo y WhatsApp el horario disponible para retirar tu paquete en almacén.
            </p>
          )}

          <Field
            label="Indicaciones adicionales (opcional)"
            hint={
              method === "PICKUP"
                ? "Ej: Día/hora estimada o nombre y cédula de quien retira."
                : "Ej: Horario en que puedes recibir o teléfono alterno."
            }
          >
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas para tu entrega…"
              maxLength={300}
            />
          </Field>

          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {doneMsg ? (
            <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{doneMsg}</span>
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cerrar
            </Button>
            <Button type="button" disabled={pending || selectedIds.length === 0} onClick={handleSubmit}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Guardar opción de retiro
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
