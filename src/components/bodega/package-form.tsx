"use client";
import { useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { OrderLinkSelect } from "@/components/bodega/order-link-select";
import { PackagePhotoField } from "@/components/bodega/package-photo-field";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { registerPackage } from "@/actions/warehouse";
import { DEFAULT_ORIGINS, SHIPMENT_LABEL, type OriginOption, type PackageOrigin } from "@/lib/constants";
import { getPackageStatusLabel } from "@/lib/package-labels";

/**
 * Formulario de recepción. Pasa `clientId` (ficha de bodega) o `byCode` (admin: se teclea el Código de Cliente).
 * El «Origen / Almacén» cambia el texto del estado 2 («En bodega / Aduana USA» vs «En aduana / China»).
 * Con «Por recibir» peso y medidas son opcionales; al llegar se registra la misma guía y se completan.
 */
export function PackageForm({
  clientId,
  byCode = false,
  defaultOrigin = "CHINA",
  origins = DEFAULT_ORIGINS,
}: {
  clientId?: string;
  byCode?: boolean;
  defaultOrigin?: PackageOrigin;
  origins?: OriginOption[];
}) {
  const [last, setLast] = useState<string | null>(null);
  const [initial, setInitial] = useState<string>("RECEIVED_AT_WAREHOUSE");
  const [origin, setOrigin] = useState<PackageOrigin>(defaultOrigin);
  const [code, setCode] = useState("");
  const [resetKey, setResetKey] = useState(0); // reinicia el selector de orden tras cada registro
  const needsMeasures = initial !== "PRE_ALERT";
  const first = useRef<HTMLInputElement>(null);

  return (
    <ActionForm
      action={registerPackage}
      submitLabel="Registrar paquete"
      resetOnSuccess
      buttonClassName="h-12 px-8 text-base"
      onSuccess={(res) => {
        setLast(`${res.trackingCode} → ${res.clientLabel}${res.claimed ? " (estaba por recibir: se completó)" : ""}`);
        setCode("");
        setResetKey((k) => k + 1);
        setOrigin(defaultOrigin);
        setInitial("RECEIVED_AT_WAREHOUSE");
        first.current?.focus(); // listo para escanear la siguiente guía
      }}
    >
      {clientId ? <input type="hidden" name="clientId" value={clientId} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {byCode ? (
          <Field label="Código del cliente" hint="Ej: GS-1042 (basta con escribir 1042)">
            <Input name="clientCode" required autoComplete="off" className="font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
        ) : null}
        <Field label="Número de guía (escanéala o escríbela)" className={byCode ? "" : "sm:col-span-2"}>
          <Input ref={first} name="trackingCode" required autoFocus={!byCode} autoComplete="off" className="h-12 font-mono text-lg uppercase" />
        </Field>

        <div className="sm:col-span-2">
          <OrderLinkSelect key={resetKey} clientId={clientId} clientCode={byCode ? code : undefined} />
        </div>

        <Field label="Nombre o contenido"><Input name="description" placeholder="Ej: Zapatillas Nike" /></Field>
        <Field label="Tienda (opcional)"><Input name="store" placeholder="Shein, Amazon, AliExpress, Temu…" /></Field>
        <Field label="Cantidad de paquetes"><Input name="packageCount" type="number" min={1} max={999} defaultValue={1} required /></Field>
        <Field label="Nº de lote (opcional)"><Input name="lotNumber" placeholder="Ej: L-2026-014" className="uppercase" /></Field>
        <Field label="Courier / transportista"><Input name="carrier" placeholder="Amazon, UPS, DHL…" /></Field>
        <Field label="Tipo de envío">
          <Select name="shipmentType" defaultValue="AIR" required>
            {Object.entries(SHIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>

        <Field label="Origen / Almacén" hint="De dónde viene el paquete.">
          <Select name="origin" value={origin} onChange={(e) => setOrigin(e.target.value as PackageOrigin)} required>
            {origins.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label="Estado al registrar" hint={needsMeasures ? "Elige dónde se encuentra el paquete ahora." : "Compra hecha, aún no llega: peso y medidas se completan al recibirlo."}>
          <Select name="initialStatus" value={initial} onChange={(e) => setInitial(e.target.value)}>
            {(["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP"] as const).map((s) => (
              <option key={s} value={s}>{getPackageStatusLabel(s, origin)}</option>
            ))}
          </Select>
        </Field>

        <Field label="Peso (kg)"><Input name="weightKg" inputMode="decimal" required={needsMeasures} placeholder="0.00" /></Field>
        <Field label="Llegada estimada (opcional)"><Input name="estimatedArrivalDate" type="date" /></Field>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <Field label="Largo (cm)"><Input name="lengthCm" inputMode="decimal" required={needsMeasures} /></Field>
          <Field label="Ancho (cm)"><Input name="widthCm" inputMode="decimal" required={needsMeasures} /></Field>
          <Field label="Alto (cm)"><Input name="heightCm" inputMode="decimal" required={needsMeasures} /></Field>
        </div>
        <PackagePhotoField key={`photo-${resetKey}`} />
        <Field label="Observaciones de bodega (internas)" className="sm:col-span-2"><Textarea name="notes" className="min-h-[72px]" /></Field>
      </div>
      {last ? <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Registrado: {last}. Puedes escanear el siguiente.</p> : null}
    </ActionForm>
  );
}
