// Módulo PURO (sin Prisma ni Next): lo usan el servidor, el cliente (vista previa) y los tests.
import Decimal from "decimal.js";

export type FeeTypeLite = "PERCENT" | "FIXED";
export const EXCLUDED_ITEM_STATUSES = ["REJECTED", "UNAVAILABLE"];

export const D = (v: unknown) => new Decimal(String(v ?? 0) === "" ? "0" : String(v ?? 0));
export const round2 = (v: Decimal) => v.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export interface TotalsInput {
  items: { quantity: number; unitPrice: unknown; status: string }[];
  feeType: FeeTypeLite;
  feeValue: unknown;
  shippingCost: unknown;
  taxesAmount: unknown;
  commissionsAmount: unknown;
  discountAmount: unknown;
  paidAmount: unknown;
}

export function calculateTotals(i: TotalsInput) {
  const subtotal = round2(
    i.items
      .filter((it) => !EXCLUDED_ITEM_STATUSES.includes(it.status))
      .reduce((acc, it) => acc.plus(D(it.unitPrice).times(it.quantity)), new Decimal(0)),
  );

  const feeAmount = round2(i.feeType === "PERCENT" ? subtotal.times(D(i.feeValue)).div(100) : D(i.feeValue));

  const total = round2(
    subtotal.plus(feeAmount).plus(D(i.shippingCost)).plus(D(i.taxesAmount)).plus(D(i.commissionsAmount)).minus(D(i.discountAmount)),
  );

  const paidAmount = round2(D(i.paidAmount));
  const balanceDue = round2(Decimal.max(total.minus(paidAmount), 0));

  return { subtotal, feeAmount, total, paidAmount, balanceDue };
}

export type PaymentState = "UNPAID" | "PARTIAL" | "PAID" | "OVERPAID";

export function paymentState(total: unknown, paid: unknown): PaymentState {
  const t = D(total);
  const p = D(paid);
  if (p.lte(0)) return "UNPAID";
  if (p.gt(t)) return "OVERPAID";
  if (p.eq(t)) return "PAID";
  return "PARTIAL";
}

export const PAYMENT_STATE_LABEL: Record<PaymentState, string> = {
  UNPAID: "Sin pagar",
  PARTIAL: "Pago parcial",
  PAID: "Pagado",
  OVERPAID: "Sobrepago",
};
