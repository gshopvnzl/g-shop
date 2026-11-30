"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { paymentSchema, formToObject } from "@/lib/validators";
import { recalcOrderTotals } from "@/services/order-totals";
import { audit } from "@/services/audit.service";
import { D, round2 } from "@/lib/totals";
import { removeFile } from "@/lib/storage";

const revalidate = (orderId: string) => {
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/payments");
  revalidatePath("/admin");
};

export async function registerPayment(formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const p = paymentSchema.parse(formToObject(formData));

    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: p.orderId } });
      if (order.status === "DRAFT" || order.status === "CANCELLED") {
        throw new AppError("GUARD", "Solo se registran pagos en órdenes cotizadas o posteriores (no en borrador ni canceladas).");
      }
      const sameCurrency = p.currency === order.currency;
      const rate = sameCurrency ? D(1) : D(p.exchangeRate);
      if (!sameCurrency && rate.lte(0)) {
        throw new AppError("VALIDATION", `Indica la tasa de cambio: cuántos ${order.currency} vale 1 ${p.currency}.`);
      }
      const converted = round2(D(p.amount).times(rate));

      const created = await tx.payment.create({
        data: {
          orderId: p.orderId,
          amount: p.amount,
          currency: p.currency,
          exchangeRate: rate.toFixed(6),
          amountInOrderCurrency: converted.toFixed(2),
          method: p.method,
          status: "CONFIRMED",
          reference: p.reference ?? null,
          paidAt: p.paidAt,
          notes: p.notes ?? null,
          receiptUrl: p.receiptUrl ?? null,
          receiptKey: p.receiptKey ?? null,
          recordedById: admin.id,
          confirmedAt: new Date(),
        },
      });
      await tx.order.update({ where: { id: p.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, p.orderId);
      await audit(tx, {
        actorId: admin.id, action: "payment.created", entity: "Payment", entityId: created.id,
        after: { orderId: p.orderId, amount: p.amount, currency: p.currency, converted: converted.toFixed(2) },
      });
    });
    revalidate(p.orderId);
  });
}

/** Un pago no se borra: se marca RECHAZADO y se recalcula el saldo (queda el historial). */
export async function rejectPayment(paymentId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const pay = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: paymentId }, data: { status: "REJECTED", confirmedAt: null } });
      await tx.order.update({ where: { id: pay.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, pay.orderId);
      await audit(tx, { actorId: admin.id, action: "payment.rejected", entity: "Payment", entityId: paymentId, before: { status: pay.status } });
    });
    revalidate(pay.orderId);
  });
}

export async function confirmPayment(paymentId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const pay = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: paymentId }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
      await tx.order.update({ where: { id: pay.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, pay.orderId);
      await audit(tx, { actorId: admin.id, action: "payment.confirmed", entity: "Payment", entityId: paymentId, before: { status: pay.status } });
    });
    revalidate(pay.orderId);
  });
}

export async function deleteReceipt(paymentId: string) {
  return safe(async () => {
    await requireAdmin();
    const pay = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    await prisma.payment.update({ where: { id: paymentId }, data: { receiptUrl: null, receiptKey: null } });
    await removeFile(pay.receiptKey);
    revalidate(pay.orderId);
  });
}
