"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Truck } from "lucide-react";
import { managePackageDelivery } from "@/actions/warehouse";
import type { PackageRow } from "@/components/bodega/package-row";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  DELIVERY_METHOD_LABEL,
  DELIVERY_STATUS_LABEL,
  NATIONAL_CARRIERS,
  type DeliveryMethod,
  type DeliveryRequestStatus,
} from "@/lib/constants";

export function PackageDeliveryButton({
  row,
  compact = false,
  onSaved,
}: {
  row: PackageRow;
  compact?: boolean;
  onSaved?: (msg: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<DeliveryMethod | "">(row.deliveryMethod ?? "");
  const [status, setStatus] = useState<DeliveryRequestStatus>(row.deliveryStatus ?? "CONFIRMED");
  const [agency, setAgency] = useState<string>(row.deliveryAgency ?? "MRW");
  const [address, setAddress] = useState<string>(row.deliveryAddress ?? "");
  const [notes, setNotes] = useState<string>(row.deliveryNotes ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleOpen() {
    setMethod(row.deliveryMethod ?? "PICKUP");
    setStatus(row.deliveryStatus === "REQUESTED" ? "CONFIRMED" : row.deliveryStatus ?? "CONFIRMED");
    setAgency(row.deliveryAgency ?? "MRW");
    setAddress(row.deliveryAddress ?? "");
    setNotes(row.deliveryNotes ?? "");
    setError(null);
    setOpen(true);
  }

  function handleSave(clear = false) {
    setError(null);
    startTransition(async () => {
      const chosenMethod = clear || !method ? null : method;
      const res = await managePackageDelivery({
        packageId: row.id,
        method: chosenMethod,
        status: chosenMethod ? status : null,
        agency: chosenMethod === "NATIONAL_SHIPPING" ? agency : null,
        address: chosenMethod && chosenMethod !== "PICKUP" ? address : null,
        notes: chosenMethod ? notes : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      onSaved?.(
        chosenMethod
          ? `Retiro de ${row.trackingCode} actualizado: ${DELIVERY_METHOD_LABEL[chosenMethod]} (${DELIVERY_STATUS_LABEL[status]}).`
          : `Se limpió la solicitud de retiro de ${row.trackingCode}.`,
      );
      router.refresh();
    });
  }

  const hasPending = row.deliveryStatus === "REQUESTED";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title={
          row.deliveryMethod
            ? `Gestionar ${DELIVERY_METHOD_LABEL[row.deliveryMethod]} (${row.deliveryStatus ? DELIVERY_STATUS_LABEL[row.deliveryStatus] : ""})`
            : "Gestionar opción de retiro / delivery / envío nacional"
        }
        className={
          compact
            ? `inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                hasPending
                  ? "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  : row.deliveryMethod
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "border-input bg-card text-foreground hover:bg-muted"
              }`
            : `inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                hasPending
                  ? "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-input bg-card text-foreground hover:bg-muted"
              }`
        }
      >
        <Truck className="h-3.5 w-3.5" />
        {compact ? null : <span>{hasPending ? "Coordinar retiro" : "Retiro / entrega"}</span>}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Retiro / entrega · ${row.trackingCode}`}
        description={`${row.clientCode} · ${row.clientName}`}
      >
        <div className="space-y-3.5">
          <Field label="Modalidad de entrega">
            <Select value={method} onChange={(e) => setMethod(e.target.value as DeliveryMethod)}>
              <option value="PICKUP">{DELIVERY_METHOD_LABEL.PICKUP}</option>
              <option value="DELIVERY">{DELIVERY_METHOD_LABEL.DELIVERY}</option>
              <option value="NATIONAL_SHIPPING">{DELIVERY_METHOD_LABEL.NATIONAL_SHIPPING}</option>
            </Select>
          </Field>

          <Field label="Estado de la coordinación" hint="Al pasar a «Confirmado» o «Despachado», el cliente recibe un correo automático.">
            <Select value={status} onChange={(e) => setStatus(e.target.value as DeliveryRequestStatus)}>
              <option value="REQUESTED">{DELIVERY_STATUS_LABEL.REQUESTED}</option>
              <option value="CONFIRMED">{DELIVERY_STATUS_LABEL.CONFIRMED}</option>
              <option value="COMPLETED">{DELIVERY_STATUS_LABEL.COMPLETED}</option>
            </Select>
          </Field>

          {method === "NATIONAL_SHIPPING" ? (
            <Field label="Agencia de envío nacional">
              <Select value={agency} onChange={(e) => setAgency(e.target.value)}>
                {NATIONAL_CARRIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          {method && method !== "PICKUP" ? (
            <Field label={method === "NATIONAL_SHIPPING" ? "Ciudad / oficina de destino" : "Dirección de delivery"}>
              <Textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
            </Field>
          ) : null}

          <Field
            label="Notas / guía nacional / horario"
            hint="El cliente verá estas indicaciones en su portal y en el correo."
          >
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Guía MRW #123456 · Retiro de 9am a 5pm…"
              maxLength={300}
            />
          </Field>

          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {row.deliveryMethod ? (
              <Button type="button" variant="ghost" className="text-xs text-destructive" disabled={pending} onClick={() => handleSave(true)}>
                Quitar solicitud
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="button" disabled={pending} onClick={() => handleSave(false)}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Guardar cambios
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
