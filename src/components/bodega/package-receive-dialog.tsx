"use client";
import { useState } from "react";
import { PackageCheck } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { OrderLinkSelect } from "@/components/bodega/order-link-select";
import { PackagePhotoField } from "@/components/bodega/package-photo-field";
import { PackageRateCalculator } from "@/components/bodega/package-rate-calculator";
import type { PackageRow } from "@/components/bodega/package-row";
import { Modal } from "@/components/ui/modal";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { receivePreAlert } from "@/actions/warehouse";
import { DEFAULT_ORIGINS, SHIPMENT_LABEL, type OriginOption, type PackageOrigin } from "@/lib/constants";
import { getPackageStatusLabel } from "@/lib/package-labels";

/** Botón rápido «Recibir» para pre-alertas: completa peso/medidas y mueve a bodega en un solo paso. */
export function PackageReceiveButton({
  row,
  origins = DEFAULT_ORIGINS,
  onReceived,
}: {
  row: PackageRow;
  origins?: OriginOption[];
  onReceived?: (trackingCode: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState<PackageOrigin>(row.origin);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOrigin(row.origin);
          setOpen(true);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-brand-foreground shadow-sm transition hover:brightness-105"
        title="Registrar llegada a bodega con peso y medidas finales"
      >
        <PackageCheck className="h-4 w-4" /> Recibir
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Recibir pre-alerta ${row.trackingCode}`}
        description={`${row.clientCode} · ${row.clientName} · Pasará a «${getPackageStatusLabel("RECEIVED_AT_WAREHOUSE", origin)}»`}
      >
        <ActionForm
          action={receivePreAlert.bind(null, row.id)}
          submitLabel="Marcar recibido en bodega"
          buttonClassName="h-11 px-5 text-sm font-semibold"
          onSuccess={(res: { trackingCode: string }) => {
            setOpen(false);
            onReceived?.(res.trackingCode);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Número de guía" className="sm:col-span-2">
              <Input name="trackingCode" required defaultValue={row.trackingCode} className="font-mono uppercase" />
            </Field>
            <PackageRateCalculator
              originCode={origin}
              origins={origins}
              defaultWeightKg={row.weightKg}
              defaultRatePerKg={row.ratePerKg}
              defaultRateCurrency={row.rateCurrency}
              defaultExchangeToUsd={row.rateExchangeToUsd}
              autoFocusWeight
            />
            <Field label="Cantidad de paquetes" className="sm:col-span-2">
              <Input name="packageCount" type="number" min={1} max={999} defaultValue={row.packageCount} required />
            </Field>
            <div className="grid grid-cols-3 gap-3 sm:col-span-2">
              <Field label="Largo cm (opcional)">
                <Input name="lengthCm" inputMode="decimal" defaultValue={row.lengthCm ?? ""} />
              </Field>
              <Field label="Ancho cm (opcional)">
                <Input name="widthCm" inputMode="decimal" defaultValue={row.widthCm ?? ""} />
              </Field>
              <Field label="Alto cm (opcional)">
                <Input name="heightCm" inputMode="decimal" defaultValue={row.heightCm ?? ""} />
              </Field>
            </div>
            <Field label="Origen / Almacén">
              <Select name="origin" value={origin} onChange={(e) => setOrigin(e.target.value as PackageOrigin)} required>
                {origins.map((o) => (
                  <option key={o.code} value={o.code}>{o.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Tipo de envío">
              <Select name="shipmentType" defaultValue={row.shipmentType} required>
                {Object.entries(SHIPMENT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>
            <Field label="Tienda">
              <Input name="store" defaultValue={row.store ?? ""} />
            </Field>
            <Field label="Nº de lote">
              <Input name="lotNumber" defaultValue={row.lotNumber ?? ""} className="uppercase" />
            </Field>
            <Field label="Nombre o contenido">
              <Input name="description" defaultValue={row.description ?? ""} />
            </Field>
            <Field label="Courier">
              <Input name="carrier" defaultValue={row.carrier ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <OrderLinkSelect clientId={row.clientId} defaultOrderId={row.orderId} />
            </div>
            <Field label="Llegada estimada">
              <Input name="estimatedArrivalDate" type="date" defaultValue={row.estimatedArrivalISO} />
            </Field>
            <PackagePhotoField initialUrl={row.photoUrl} initialKey={row.photoKey} />
            <Field label="Observaciones de bodega (internas)" className="sm:col-span-2">
              <Textarea name="notes" defaultValue={row.notes ?? ""} className="min-h-[64px]" />
            </Field>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
