"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { createOrder } from "@/actions/orders";
import { useOrderBuilder } from "@/stores/order-builder.store";
import { calculateTotals } from "@/lib/totals";
import { referenceAmount } from "@/lib/currency-reference";
import { CURRENCIES } from "@/lib/constants";
import { formatMoney } from "@/lib/utils";

type Props = {
  clients: { id: string; name: string }[];
  preselectedClientId?: string;
  defaults: { currency: string; feeType: "PERCENT" | "FIXED"; feeValue: string };
};

const num = (s: string) => s.replace(",", ".").trim() || "0";

export function OrderBuilder({ clients, preselectedClientId, defaults }: Props) {
  const { items, addItem, updateItem, removeItem, reset } = useOrderBuilder();
  const [p, setP] = useState({
    currency: defaults.currency,
    feeType: defaults.feeType,
    feeValue: defaults.feeValue,
    shippingCost: "0",
    taxesAmount: "0",
    commissionsAmount: "0",
    discountAmount: "0",
    localCurrency: "",
    exchangeRate: "",
  });
  const set = (k: keyof typeof p) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setP((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => () => reset(), [reset]);

  const totals = useMemo(() => {
    try {
      return calculateTotals({
        items: items.map((i) => ({ quantity: Number(i.quantity) || 0, unitPrice: num(i.unitPrice), status: "PENDING" })),
        feeType: p.feeType,
        feeValue: num(p.feeValue),
        shippingCost: num(p.shippingCost),
        taxesAmount: num(p.taxesAmount),
        commissionsAmount: num(p.commissionsAmount),
        discountAmount: num(p.discountAmount),
        paidAmount: 0,
      });
    } catch {
      return null; // algún campo con texto inválido mientras se escribe
    }
  }, [items, p]);

  // Referencia solo si hay otra moneda distinta de la base y una tasa real (> 0 y ≠ 1)
  const reference = totals ? referenceAmount(totals.total.toFixed(2), p.currency, p.localCurrency, p.exchangeRate) : null;

  return (
    <ActionForm
      submitLabel="Crear orden"
      action={(fd) =>
        createOrder({
          ...Object.fromEntries(fd.entries()),
          items: items
            .filter((i) => i.title.trim() || i.unitPrice.trim())
            .map(({ key: _key, ...rest }) => rest),
        })
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card data-tour="order-params">
            <CardHeader><CardTitle>Cliente y tarifas</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Cliente" className="sm:col-span-2">
                <Select name="clientId" required defaultValue={preselectedClientId ?? ""}>
                  <option value="" disabled>Selecciona un cliente…</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Moneda de la orden">
                <Select name="currency" value={p.currency} onChange={set("currency")}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Tarifa del Personal Shopper">
                <div className="flex gap-2">
                  <Select name="feeType" value={p.feeType} onChange={set("feeType")} className="w-44 shrink-0">
                    <option value="PERCENT">Porcentaje</option>
                    <option value="FIXED">Monto fijo</option>
                  </Select>
                  <Input name="feeValue" inputMode="decimal" value={p.feeValue} onChange={set("feeValue")} aria-label="Valor de la tarifa" />
                </div>
              </Field>
              <Field label="Envío / flete"><Input name="shippingCost" inputMode="decimal" value={p.shippingCost} onChange={set("shippingCost")} /></Field>
              <Field label="Impuestos"><Input name="taxesAmount" inputMode="decimal" value={p.taxesAmount} onChange={set("taxesAmount")} /></Field>
              <Field label="Comisiones"><Input name="commissionsAmount" inputMode="decimal" value={p.commissionsAmount} onChange={set("commissionsAmount")} /></Field>
              <Field label="Descuento"><Input name="discountAmount" inputMode="decimal" value={p.discountAmount} onChange={set("discountAmount")} /></Field>
              <Field label="Moneda local de referencia (opcional)">
                <Select name="localCurrency" value={p.localCurrency} onChange={set("localCurrency")}>
                  <option value="">—</option>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Tasa de cambio (1 moneda orden = X local)"><Input name="exchangeRate" inputMode="decimal" placeholder="Ej: 36.5" value={p.exchangeRate} onChange={set("exchangeRate")} /></Field>
              <Field label="Notas visibles para el cliente" className="sm:col-span-2"><Textarea name="clientNotes" /></Field>
              <Field label="Notas internas (solo tú)" className="sm:col-span-2"><Textarea name="internalNotes" /></Field>
            </CardContent>
          </Card>

          <Card data-tour="order-items">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Productos</CardTitle>
              <Button type="button" size="sm" variant="outline" onClick={addItem}><Plus className="h-4 w-4" /> Añadir producto</Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.map((it, idx) => (
                <fieldset key={it.key} className="space-y-3 rounded-md border bg-background p-4">
                  <legend className="px-1 text-sm font-medium">Producto {idx + 1}</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Título" className="sm:col-span-2"><Input value={it.title} onChange={(e) => updateItem(it.key, { title: e.target.value })} placeholder="Ej: Vestido midi floral" /></Field>
                    <Field label="Enlace del producto" className="sm:col-span-2"><Input type="url" value={it.productUrl} onChange={(e) => updateItem(it.key, { productUrl: e.target.value })} placeholder="https://…" /></Field>
                    <Field label="Tienda"><Input value={it.store} onChange={(e) => updateItem(it.key, { store: e.target.value })} placeholder="Zara, Amazon, Shein…" /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Cantidad"><Input type="number" min={1} value={it.quantity} onChange={(e) => updateItem(it.key, { quantity: e.target.value })} /></Field>
                      <Field label="Precio unitario"><Input inputMode="decimal" value={it.unitPrice} onChange={(e) => updateItem(it.key, { unitPrice: e.target.value })} placeholder="0.00" /></Field>
                    </div>
                    <Field label="Talla"><Input value={it.size} onChange={(e) => updateItem(it.key, { size: e.target.value })} /></Field>
                    <Field label="Color"><Input value={it.color} onChange={(e) => updateItem(it.key, { color: e.target.value })} /></Field>
                    <Field label="Otra variante"><Input value={it.variant} onChange={(e) => updateItem(it.key, { variant: e.target.value })} /></Field>
                    <Field label="Notas"><Input value={it.notes} onChange={(e) => updateItem(it.key, { notes: e.target.value })} /></Field>
                  </div>
                  {items.length > 1 ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(it.key)}>
                      <Trash2 className="h-4 w-4" /> Quitar
                    </Button>
                  ) : null}
                </fieldset>
              ))}
              <p className="text-xs text-muted-foreground">Las fotos (hasta 3 por producto) se suben en la ficha de la orden, después de crearla.</p>
            </CardContent>
          </Card>
        </div>

        <aside data-tour="order-preview" className="lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader><CardTitle>Vista previa del presupuesto</CardTitle></CardHeader>
            <CardContent>
              {totals ? (
                <dl className="space-y-2 text-sm">
                  <Row label="Subtotal productos" value={formatMoney(totals.subtotal.toFixed(2), p.currency)} />
                  <Row label="Tarifa Personal Shopper" value={formatMoney(totals.feeAmount.toFixed(2), p.currency)} />
                  <Row label="Envío / flete" value={formatMoney(num(p.shippingCost), p.currency)} />
                  <Row label="Impuestos" value={formatMoney(num(p.taxesAmount), p.currency)} />
                  <Row label="Comisiones" value={formatMoney(num(p.commissionsAmount), p.currency)} />
                  <Row label="Descuento" value={`− ${formatMoney(num(p.discountAmount), p.currency)}`} />
                  <div className="border-t pt-2"><Row label="Total final" value={formatMoney(totals.total.toFixed(2), p.currency)} strong /></div>
                  {reference ? <Row label={`Referencia en ${reference.currency}`} value={formatMoney(reference.amount, reference.currency)} /> : null}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">Revisa los números: algún campo no es válido.</p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Vista previa. El servidor recalcula el total definitivo al guardar.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </ActionForm>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</dt>
      <dd className={strong ? "font-display text-lg font-semibold" : ""}>{value}</dd>
    </div>
  );
}
