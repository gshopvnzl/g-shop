"use client";
import { useState } from "react";
import { PackagePlus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import { createPreAlert } from "@/actions/client-portal";
import { DEFAULT_ORIGINS, PRE_ALERT_STORES, SHIPMENT_LABEL, type OriginOption, type PackageOrigin } from "@/lib/constants";

type CreatedPreAlert = {
  packageId: string;
  trackingCode: string;
  store: string | null;
  packageCount: number;
};

/** Botón + modal para que el cliente pre-alerte su paquete dentro de la app y reciba un toast al crearlo. */
export function PreAlertButton({
  defaultOrigin = "CHINA",
  origins = DEFAULT_ORIGINS,
  label = "Pre-alertar paquete",
  className,
}: {
  defaultOrigin?: PackageOrigin;
  origins?: OriginOption[];
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [storeChoice, setStoreChoice] = useState<string>(PRE_ALERT_STORES[0]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  return (
    <>
      <button
        type="button"
        data-tour="c-prealert"
        onClick={() => {
          setStoreChoice(PRE_ALERT_STORES[0]);
          setOpen(true);
        }}
        className={
          className ??
          "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand px-4 text-sm font-bold uppercase tracking-wide text-brand-foreground shadow-md shadow-brand/25 transition hover:brightness-105 sm:px-5"
        }
      >
        <PackagePlus className="h-4 w-4" /> {label}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Pre-alertar paquete"
        description="Avisa que tu compra va en camino al almacén. El peso y las dimensiones son opcionales."
      >
        <ActionForm
          action={createPreAlert}
          submitLabel="Enviar pre-alerta"
          resetOnSuccess
          buttonClassName="h-11 px-6 text-sm font-bold uppercase tracking-wide"
          onSuccess={(res: CreatedPreAlert) => {
            setOpen(false);
            setStoreChoice(PRE_ALERT_STORES[0]);
            const qty = res.packageCount > 1 ? `${res.packageCount} paquetes` : "1 paquete";
            setToast({
              title: "¡Pre-alerta creada!",
              description: `Tracking ${res.trackingCode}${res.store ? ` · ${res.store}` : ""} (${qty}) ya aparece en tus pre-alertas.`,
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Número de paquete / seguimiento" hint="Código de tracking que te dio la tienda o courier.">
              <Input
                name="trackingCode"
                required
                autoComplete="off"
                placeholder="Ej: TBA123456789"
                className="font-mono uppercase"
              />
            </Field>

            <Field label="Cantidad de paquetes por este tracking" hint="Si vienen varios bultos con la misma guía.">
              <Input
                name="packageCount"
                type="number"
                min={1}
                max={999}
                defaultValue={1}
                required
              />
            </Field>

            <Field label="Tienda donde compraste" className={storeChoice === "Otra" ? "" : "sm:col-span-2"}>
              <Select
                name="store"
                value={storeChoice}
                onChange={(e) => setStoreChoice(e.target.value)}
                required
              >
                {PRE_ALERT_STORES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="Otra">Otra tienda…</option>
              </Select>
            </Field>

            {storeChoice === "Otra" ? (
              <Field label="Nombre de la tienda">
                <Input
                  name="customStore"
                  required
                  placeholder="Ej: Zara, Nike, MercadoLibre…"
                />
              </Field>
            ) : null}

            <Field label="Almacén de destino">
              <Select name="origin" defaultValue={defaultOrigin} required>
                {origins.map((o) => (
                  <option key={o.code} value={o.code}>{o.label}</option>
                ))}
              </Select>
            </Field>

            <Field label="Tipo de envío">
              <Select name="shipmentType" defaultValue="AIR" required>
                {Object.entries(SHIPMENT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>

            <Field label="Peso en kg (opcional)">
              <Input name="weightKg" inputMode="decimal" placeholder="Ej: 1.50" />
            </Field>

            <Field label="Contenido o descripción (opcional)">
              <Input name="description" placeholder="Ej: Ropa, zapatos, accesorios…" maxLength={200} />
            </Field>

            <fieldset className="min-w-0 space-y-1.5 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium leading-snug">Dimensiones en cm (opcionales)</legend>
              <div className="grid grid-cols-3 gap-3">
                <Input name="heightCm" inputMode="decimal" placeholder="Alto (cm)" aria-label="Alto en centímetros (opcional)" />
                <Input name="widthCm" inputMode="decimal" placeholder="Ancho (cm)" aria-label="Ancho en centímetros (opcional)" />
                <Input name="lengthCm" inputMode="decimal" placeholder="Largo (cm)" aria-label="Largo en centímetros (opcional)" />
              </div>
            </fieldset>
          </div>
        </ActionForm>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
