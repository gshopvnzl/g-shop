"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import type { ShipmentType } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import { deleteMyPreAlert, updateMyPreAlert } from "@/actions/client-portal";
import { DEFAULT_ORIGINS, PRE_ALERT_STORES, SHIPMENT_LABEL, type OriginOption, type PackageOrigin } from "@/lib/constants";

export type EditablePreAlert = {
  id: string;
  trackingCode: string;
  store: string | null;
  packageCount: number;
  description: string | null;
  origin: PackageOrigin;
  shipmentType: ShipmentType;
  weightKg: string | null;
  lengthCm: string | null;
  widthCm: string | null;
  heightCm: string | null;
};

function isPresetStore(store: string | null): store is (typeof PRE_ALERT_STORES)[number] {
  return !!store && (PRE_ALERT_STORES as readonly string[]).includes(store);
}

/** Acciones de editar y cancelar una pre-alerta propia (solo disponibles mientras está en PRE_ALERT). */
export function PreAlertRowActions({ item, origins = DEFAULT_ORIGINS }: { item: EditablePreAlert; origins?: OriginOption[] }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [storeChoice, setStoreChoice] = useState<string>(() =>
    isPresetStore(item.store) ? item.store : item.store ? "Otra" : PRE_ALERT_STORES[0],
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDelete, startDelete] = useTransition();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  function openEdit() {
    setStoreChoice(isPresetStore(item.store) ? item.store : item.store ? "Otra" : PRE_ALERT_STORES[0]);
    setEditOpen(true);
  }

  function confirmDelete() {
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteMyPreAlert(item.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      setDeleteOpen(false);
      setToast({
        title: "Pre-alerta cancelada",
        description: `Se eliminó la pre-alerta ${res.trackingCode}.`,
      });
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={openEdit}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
          title="Editar pre-alerta"
        >
          <Pencil className="h-3.5 w-3.5" /> Editar
        </button>
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-destructive/30 bg-card px-2.5 text-xs font-medium text-destructive hover:bg-destructive/5"
          title="Cancelar pre-alerta"
        >
          <Trash2 className="h-3.5 w-3.5" /> Cancelar
        </button>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Editar pre-alerta ${item.trackingCode}`}
        description="Puedes ajustar los datos mientras tu paquete aún no haya sido recibido en bodega."
      >
        <ActionForm
          action={updateMyPreAlert.bind(null, item.id)}
          submitLabel="Guardar cambios"
          buttonClassName="h-11 px-6 text-sm font-bold uppercase tracking-wide"
          onSuccess={(res: { trackingCode: string }) => {
            setEditOpen(false);
            setToast({
              title: "Pre-alerta actualizada",
              description: `Se guardaron los cambios de ${res.trackingCode}.`,
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Número de paquete / seguimiento">
              <Input
                name="trackingCode"
                required
                defaultValue={item.trackingCode}
                autoComplete="off"
                className="font-mono uppercase"
              />
            </Field>

            <Field label="Cantidad de paquetes por este tracking">
              <Input
                name="packageCount"
                type="number"
                min={1}
                max={999}
                defaultValue={item.packageCount}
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
                  defaultValue={!isPresetStore(item.store) ? item.store ?? "" : ""}
                  placeholder="Ej: Zara, Nike, MercadoLibre…"
                />
              </Field>
            ) : null}

            <Field label="Almacén de destino">
              <Select name="origin" defaultValue={item.origin} required>
                {origins.map((o) => (
                  <option key={o.code} value={o.code}>{o.label}</option>
                ))}
              </Select>
            </Field>

            <Field label="Tipo de envío">
              <Select name="shipmentType" defaultValue={item.shipmentType} required>
                {Object.entries(SHIPMENT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>

            <Field label="Peso en kg (opcional)">
              <Input name="weightKg" inputMode="decimal" defaultValue={item.weightKg ?? ""} placeholder="Ej: 1.50" />
            </Field>

            <Field label="Contenido o descripción (opcional)">
              <Input name="description" defaultValue={item.description ?? ""} placeholder="Ej: Ropa, zapatos…" maxLength={200} />
            </Field>

            <fieldset className="min-w-0 space-y-1.5 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium leading-snug">Dimensiones en cm (opcionales)</legend>
              <div className="grid grid-cols-3 gap-3">
                <Input name="heightCm" inputMode="decimal" defaultValue={item.heightCm ?? ""} placeholder="Alto (cm)" aria-label="Alto en centímetros (opcional)" />
                <Input name="widthCm" inputMode="decimal" defaultValue={item.widthCm ?? ""} placeholder="Ancho (cm)" aria-label="Ancho en centímetros (opcional)" />
                <Input name="lengthCm" inputMode="decimal" defaultValue={item.lengthCm ?? ""} placeholder="Largo (cm)" aria-label="Largo en centímetros (opcional)" />
              </div>
            </fieldset>
          </div>
        </ActionForm>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Cancelar pre-alerta"
        description={`¿Seguro que deseas eliminar la pre-alerta ${item.trackingCode}? Esta acción no se puede deshacer.`}
      >
        <div className="space-y-4">
          {deleteError ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {deleteError}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)} disabled={pendingDelete}>
              Volver
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={pendingDelete}>
              {pendingDelete ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Sí, cancelar pre-alerta
            </Button>
          </div>
        </div>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
