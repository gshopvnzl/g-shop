import type { Order } from "@prisma/client";
import { formatMoney, cn } from "@/lib/utils";
import { D, PAYMENT_STATE_LABEL, paymentState } from "@/lib/totals";
import { referenceAmount } from "@/lib/currency-reference";

type T = Pick<Order, "currency" | "feeType" | "feeValue" | "shippingCost" | "taxesAmount" | "commissionsAmount" | "discountAmount" | "subtotal" | "feeAmount" | "total" | "paidAmount" | "balanceDue" | "localCurrency" | "exchangeRate">;

export function TotalsBreakdown({ order, showPayments = true }: { order: T; showPayments?: boolean }) {
  const c = order.currency;
  const m = (v: unknown) => formatMoney(String(v), c);
  const state = paymentState(order.total.toString(), order.paidAmount.toString());
  const pct = D(order.total.toString()).lte(0) ? 0 : Math.min(100, D(order.paidAmount.toString()).div(order.total.toString()).times(100).toNumber());
  // Solo se muestra si hay una moneda distinta de la base Y una tasa real (> 0 y ≠ 1)
  const ref = referenceAmount(order.total.toString(), order.currency, order.localCurrency, order.exchangeRate?.toString());

  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1.5">
        <Row label="Subtotal de productos" value={m(order.subtotal)} />
        <Row label={order.feeType === "PERCENT" ? `Tarifa Personal Shopper (${order.feeValue.toString()}%)` : "Tarifa Personal Shopper (fija)"} value={m(order.feeAmount)} />
        <Row label="Envío / flete" value={m(order.shippingCost)} />
        <Row label="Impuestos" value={m(order.taxesAmount)} />
        <Row label="Comisiones" value={m(order.commissionsAmount)} />
        {D(order.discountAmount.toString()).gt(0) ? <Row label="Descuento" value={`− ${m(order.discountAmount)}`} /> : null}
        <div className="border-t pt-2"><Row label="Total final" value={m(order.total)} strong /></div>
        {ref ? <Row label={`Referencia en ${ref.currency}`} value={formatMoney(ref.amount, ref.currency)} muted /> : null}
      </dl>

      {showPayments ? (
        <div className="space-y-2 rounded-md border bg-background p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium">{PAYMENT_STATE_LABEL[state]}</span>
            <span className="text-xs text-muted-foreground">{pct.toFixed(0)}% cobrado</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Porcentaje pagado">
            <div className={cn("h-full rounded-full", state === "PAID" || state === "OVERPAID" ? "bg-emerald-500" : "bg-primary")} style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between text-xs">
            <span>Pagado: <strong>{m(order.paidAmount)}</strong></span>
            <span>Pendiente: <strong className={D(order.balanceDue.toString()).gt(0) ? "text-amber-700" : ""}>{m(order.balanceDue)}</strong></span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</dt>
      <dd className={cn(strong && "font-display text-xl font-semibold", muted && "text-muted-foreground")}>{value}</dd>
    </div>
  );
}
