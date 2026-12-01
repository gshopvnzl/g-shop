"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Field, Select } from "@/components/ui/input";
import { getClientOrderOptions, type ClientOrderOption } from "@/actions/warehouse";
import { STATUS_LABEL } from "@/lib/constants";
import type { OrderStatus } from "@prisma/client";

/**
 * «Vincular a una orden (opcional)». Aparece cuando se conoce al cliente: por `clientId` (ficha de bodega y edición)
 * o por `clientCode` (panel admin, en cuanto se escribe un código válido). Muestra el #Orden, su estado y un resumen de productos.
 */
export function OrderLinkSelect({
  clientId,
  clientCode,
  defaultOrderId,
  onClientResolved,
}: {
  clientId?: string;
  clientCode?: string;
  defaultOrderId?: string | null;
  onClientResolved?: (info: { clientLabel: string | null; preferentialRates: Record<string, string> }) => void;
}) {
  const [orders, setOrders] = useState<ClientOrderOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [clientLabel, setClientLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState(defaultOrderId ?? "");

  const code = (clientCode ?? "").trim();
  const enabled = !!clientId || code.length >= 2;

  useEffect(() => {
    if (!enabled) {
      setOrders([]);
      setClientLabel(null);
      onClientResolved?.({ clientLabel: null, preferentialRates: {} });
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await getClientOrderOptions({ clientId, clientCode: clientId ? undefined : code, includeOrderId: defaultOrderId ?? undefined });
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setError(null);
      setOrders(res.orders);
      setClientLabel(res.clientLabel);
      onClientResolved?.({ clientLabel: res.clientLabel, preferentialRates: res.preferentialRates ?? {} });
      // Si el cliente cambió y la orden elegida ya no le corresponde, se limpia
      setValue((v) => (v && !res.orders.some((o) => o.id === v) && v !== defaultOrderId ? "" : v));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [clientId, code, enabled, defaultOrderId]);

  // La orden ya vinculada siempre está en la lista, aunque falle la carga (así no se desvincula por accidente)
  const options = [...orders];
  if (defaultOrderId && !options.some((o) => o.id === defaultOrderId)) options.unshift({ id: defaultOrderId, number: 0, status: "", summary: "Orden vinculada" });

  return (
    <Field
      label="Vincular a una orden (opcional)"
      hint={
        !enabled
          ? "Escribe el código del cliente para ver sus órdenes activas."
          : clientLabel && orders.length === 0 && !loading
            ? `${clientLabel} no tiene órdenes activas: el paquete quedará independiente.`
            : "Si el paquete viene de una orden, el cliente lo verá en el seguimiento de esa orden."
      }
    >
      <div className="relative">
        <Select name="orderId" value={value} onChange={(e) => setValue(e.target.value)} disabled={!enabled && !defaultOrderId} aria-label="Orden a la que se vincula el paquete">
          <option value="">Sin orden (paquete independiente)</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.number ? `#${o.number} · ${STATUS_LABEL[o.status as OrderStatus] ?? o.status} · ${o.summary}` : o.summary}
            </option>
          ))}
        </Select>
        {loading ? <Loader2 className="pointer-events-none absolute right-9 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" /> : null}
      </div>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </Field>
  );
}
