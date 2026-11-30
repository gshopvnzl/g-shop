import type { Prisma } from "@prisma/client";
import { calculateTotals } from "@/lib/totals";

/**
 * ÚNICA función que escribe subtotal/feeAmount/total/paidAmount/balanceDue.
 * Siempre se llama dentro de una transacción tras cambiar ítems, tarifas o pagos.
 */
export async function recalcOrderTotals(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: { select: { quantity: true, unitPrice: true, status: true } } },
  });

  const agg = await tx.payment.aggregate({
    where: { orderId, status: "CONFIRMED" },
    _sum: { amountInOrderCurrency: true },
  });

  const t = calculateTotals({
    items: order.items.map((i) => ({ quantity: i.quantity, unitPrice: i.unitPrice.toString(), status: i.status })),
    feeType: order.feeType,
    feeValue: order.feeValue.toString(),
    shippingCost: order.shippingCost.toString(),
    taxesAmount: order.taxesAmount.toString(),
    commissionsAmount: order.commissionsAmount.toString(),
    discountAmount: order.discountAmount.toString(),
    paidAmount: agg._sum.amountInOrderCurrency?.toString() ?? "0",
  });

  return tx.order.update({
    where: { id: orderId },
    data: {
      subtotal: t.subtotal.toFixed(2),
      feeAmount: t.feeAmount.toFixed(2),
      total: t.total.toFixed(2),
      paidAmount: t.paidAmount.toFixed(2),
      balanceDue: t.balanceDue.toFixed(2),
    },
  });
}
