import type { Order, Payment } from "@prisma/client";
import { Paperclip } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { FileUploader } from "@/components/file-uploader";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { confirmPayment, registerPayment, rejectPayment } from "@/actions/payments";
import { CURRENCIES, PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { formatDate, formatMoney, todayISO } from "@/lib/utils";

const STATUS: Record<string, { label: string; cls: string }> = {
  CONFIRMED: { label: "Confirmado", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  PENDING: { label: "Por verificar", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  REJECTED: { label: "Rechazado", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

export function PaymentsPanel({ order, payments }: { order: Pick<Order, "id" | "currency" | "status">; payments: Payment[] }) {
  const canPay = order.status !== "DRAFT" && order.status !== "CANCELLED";
  return (
    <div className="space-y-5">
      {payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay pagos registrados.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-2 p-3 text-sm">
              <div className="space-y-0.5">
                <p className="font-medium">
                  {formatMoney(p.amount.toString(), p.currency)}
                  {p.currency !== order.currency ? <span className="font-normal text-muted-foreground"> → {formatMoney(p.amountInOrderCurrency.toString(), order.currency)} (tasa {p.exchangeRate.toString()})</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {PAYMENT_METHOD_LABEL[p.method]} · {formatDate(p.paidAt)}
                  {p.reference ? ` · Ref. ${p.reference}` : ""}
                </p>
                {p.notes ? <p className="text-xs italic text-muted-foreground">{p.notes}</p> : null}
                {p.receiptUrl ? (
                  <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                    <Paperclip className="h-3 w-3" /> Ver comprobante
                  </a>
                ) : null}
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge className={STATUS[p.status].cls}>{STATUS[p.status].label}</Badge>
                {p.status !== "CONFIRMED" ? <ActionButton action={confirmPayment.bind(null, p.id)}>Confirmar</ActionButton> : null}
                {p.status !== "REJECTED" ? <ActionButton action={rejectPayment.bind(null, p.id)} confirmMessage="¿Rechazar este pago? Dejará de contar para el saldo." variant="ghost" className="text-destructive">Rechazar</ActionButton> : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canPay ? (
        <details className="rounded-md border bg-background p-3" open={payments.length === 0}>
          <summary className="cursor-pointer text-sm font-medium">Registrar pago</summary>
          <div className="mt-3">
            <ActionForm action={registerPayment} submitLabel="Registrar pago" resetOnSuccess>
              <input type="hidden" name="orderId" value={order.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Monto"><Input name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
                <Field label="Moneda del pago">
                  <Select name="currency" defaultValue={order.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
                </Field>
                <Field label="Tasa de cambio" hint={`Solo si pagó en otra moneda: cuántos ${order.currency} vale 1 unidad de la moneda del pago.`}>
                  <Input name="exchangeRate" inputMode="decimal" defaultValue="1" />
                </Field>
                <Field label="Método">
                  <Select name="method" defaultValue="ZELLE">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}</Select>
                </Field>
                <Field label="Fecha del pago"><Input name="paidAt" type="date" required defaultValue={todayISO()} /></Field>
                <Field label="Referencia / nº de operación"><Input name="reference" /></Field>
                <Field label="Notas" className="sm:col-span-2"><Textarea name="notes" className="min-h-[56px]" /></Field>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-sm font-medium">Comprobante</p>
                  <FileUploader name="receipt" label="Adjuntar comprobante" />
                </div>
              </div>
            </ActionForm>
          </div>
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">Los pagos se registran cuando la orden ya está cotizada.</p>
      )}
    </div>
  );
}
