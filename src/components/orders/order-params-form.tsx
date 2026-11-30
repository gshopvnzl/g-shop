import type { Order } from "@prisma/client";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { CURRENCIES } from "@/lib/constants";

export function OrderParamsFields({ order }: { order: Order }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Moneda">
        <Select name="currency" defaultValue={order.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </Field>
      <Field label="Tarifa del Personal Shopper">
        <div className="flex gap-2">
          <Select name="feeType" defaultValue={order.feeType} className="w-44 shrink-0">
            <option value="PERCENT">Porcentaje</option>
            <option value="FIXED">Monto fijo</option>
          </Select>
          <Input name="feeValue" inputMode="decimal" defaultValue={order.feeValue.toString()} aria-label="Valor de la tarifa" />
        </div>
      </Field>
      <Field label="Envío / flete"><Input name="shippingCost" inputMode="decimal" defaultValue={order.shippingCost.toString()} /></Field>
      <Field label="Impuestos"><Input name="taxesAmount" inputMode="decimal" defaultValue={order.taxesAmount.toString()} /></Field>
      <Field label="Comisiones"><Input name="commissionsAmount" inputMode="decimal" defaultValue={order.commissionsAmount.toString()} /></Field>
      <Field label="Descuento"><Input name="discountAmount" inputMode="decimal" defaultValue={order.discountAmount.toString()} /></Field>
      <Field label="Moneda local de referencia">
        <Select name="localCurrency" defaultValue={order.localCurrency ?? ""}>
          <option value="">—</option>
          {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Tasa (1 moneda orden = X local)"><Input name="exchangeRate" inputMode="decimal" defaultValue={order.exchangeRate?.toString() ?? ""} /></Field>
      <Field label="Notas para el cliente" className="sm:col-span-2"><Textarea name="clientNotes" defaultValue={order.clientNotes ?? ""} /></Field>
      <Field label="Notas internas" className="sm:col-span-2"><Textarea name="internalNotes" defaultValue={order.internalNotes ?? ""} /></Field>
    </div>
  );
}
