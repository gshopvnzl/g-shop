"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { createOrderSchema, orderParamsSchema, changeStatusSchema, trackingSchema, formToObject } from "@/lib/validators";
import { recalcOrderTotals } from "@/services/order-totals";
import { assertTransition, statusTimestamps } from "@/services/order-transitions";
import { getSettings } from "@/services/settings.service";
import { buildStatusWhatsAppUrl } from "@/services/whatsapp.service";
import { audit } from "@/services/audit.service";
import { normalizeReference } from "@/lib/currency-reference";
import type { Prisma } from "@prisma/client";

async function addressSnapshot(tx: Prisma.TransactionClient, clientId: string) {
  const p = await tx.clientProfile.findUnique({ where: { userId: clientId } });
  if (!p) return undefined;
  return {
    line1: p.addressLine1, line2: p.addressLine2, city: p.city, state: p.state,
    country: p.country, postalCode: p.postalCode, notes: p.deliveryNotes,
  };
}

function revalidateOrder(orderId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createOrder(input: unknown) {
  return safe(async () => {
    const admin = await requireAdmin();
    const data = createOrderSchema.parse(input);
    const client = await prisma.user.findFirst({ where: { id: data.clientId, role: "CLIENT", deletedAt: null } });
    if (!client) throw new AppError("NOT_FOUND", "Cliente no encontrado.");

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          clientId: data.clientId,
          createdById: admin.id,
          currency: data.currency,
          feeType: data.feeType,
          feeValue: data.feeValue,
          shippingCost: data.shippingCost,
          taxesAmount: data.taxesAmount,
          commissionsAmount: data.commissionsAmount,
          discountAmount: data.discountAmount,
          ...normalizeReference(data.currency, data.localCurrency, data.exchangeRate),
          clientNotes: data.clientNotes ?? null,
          internalNotes: data.internalNotes ?? null,
          shippingAddress: await addressSnapshot(tx, data.clientId),
          items: {
            create: data.items.map((it, idx) => ({
              position: idx,
              title: it.title,
              productUrl: it.productUrl ?? null,
              store: it.store ?? null,
              size: it.size ?? null,
              color: it.color ?? null,
              variant: it.variant ?? null,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              notes: it.notes ?? null,
            })),
          },
          history: { create: { toStatus: "DRAFT", changedById: admin.id, note: "Orden creada" } },
        },
      });
      await recalcOrderTotals(tx, created.id);
      await audit(tx, {
        actorId: admin.id, action: "order.created", entity: "Order", entityId: created.id,
        after: { clientId: data.clientId, items: data.items.length },
      });
      return created;
    });

    revalidateOrder(order.id);
    return { redirectTo: `/admin/orders/${order.id}` };
  });
}

export async function updateOrderParams(orderId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const p = orderParamsSchema.parse(formToObject(formData));
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      if (order.status !== "DRAFT") {
        throw new AppError("GUARD", "Solo puedes editar tarifas en borrador. Devuelve la orden a «Borrador» para modificarla.");
      }
      await tx.order.update({
        where: { id: orderId },
        data: {
          currency: p.currency,
          feeType: p.feeType,
          feeValue: p.feeValue,
          shippingCost: p.shippingCost,
          taxesAmount: p.taxesAmount,
          commissionsAmount: p.commissionsAmount,
          discountAmount: p.discountAmount,
          ...normalizeReference(p.currency, p.localCurrency, p.exchangeRate),
          clientNotes: p.clientNotes ?? null,
          internalNotes: p.internalNotes ?? null,
          version: { increment: 1 },
        },
      });
      await recalcOrderTotals(tx, orderId);
      await audit(tx, {
        actorId: admin.id, action: "order.params_updated", entity: "Order", entityId: orderId,
        before: { currency: order.currency, feeType: order.feeType, feeValue: order.feeValue.toString() },
        after: { currency: p.currency, feeType: p.feeType, feeValue: p.feeValue },
      });
    });
    revalidateOrder(orderId);
  });
}

export async function updateOrderNotes(orderId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const clientNotes = String(formData.get("clientNotes") ?? "").trim() || null;
    const internalNotes = String(formData.get("internalNotes") ?? "").trim() || null;
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data: { clientNotes, internalNotes } });
      await audit(tx, { actorId: admin.id, action: "order.notes_updated", entity: "Order", entityId: orderId });
    });
    revalidateOrder(orderId);
  });
}

export async function changeOrderStatus(input: unknown) {
  return safe(async () => {
    const admin = await requireAdmin();
    const { orderId, toStatus, note, expectedVersion, force } = changeStatusSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      await recalcOrderTotals(tx, orderId); // guards con cifras al día
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
      if (order.version !== expectedVersion) {
        throw new AppError("CONFLICT", "La orden fue modificada desde otra sesión. Recarga la página.");
      }
      const settings = await getSettings(tx);
      assertTransition(toStatus, {
        status: order.status,
        items: order.items,
        total: order.total.toString(),
        paidAmount: order.paidAmount.toString(),
        balanceDue: order.balanceDue.toString(),
        depositPercent: settings.depositPercent.toString(),
        force,
      });
      if (toStatus === "CANCELLED" && !note) throw new AppError("VALIDATION", "Indica el motivo de la cancelación.");

      const extra: Prisma.OrderUpdateManyMutationInput = {};
      if (toStatus === "QUOTED") {
        extra.quoteExpiresAt = new Date(Date.now() + settings.quoteValidDays * 864e5);
        extra.shippingAddress = (await addressSnapshot(tx, order.clientId)) ?? undefined;
      }
      if (toStatus === "CANCELLED") extra.cancelReason = note;
      if (toStatus === "DRAFT") extra.cancelReason = null;

      const res = await tx.order.updateMany({
        where: { id: orderId, version: expectedVersion },
        data: { status: toStatus, version: { increment: 1 }, ...statusTimestamps(toStatus), ...extra },
      });
      if (res.count !== 1) throw new AppError("CONFLICT", "Conflicto de versión. Recarga la página.");

      if (toStatus === "DRAFT") {
        // Al volver a borrador la cotización se invalida: todos los ítems vuelven a «Pendiente»
        await tx.orderItem.updateMany({
          where: { orderId },
          data: { status: "PENDING", rejectionReason: null, purchasedAt: null },
        });
        await recalcOrderTotals(tx, orderId);
      }

      await tx.statusHistory.create({
        data: { orderId, fromStatus: order.status, toStatus, changedById: admin.id, note: note ?? null },
      });
      await audit(tx, {
        actorId: admin.id, action: "order.status_changed", entity: "Order", entityId: orderId,
        before: { status: order.status }, after: { status: toStatus, forced: !!force },
      });
    });

    revalidateOrder(orderId);
    const whatsappUrl = await buildStatusWhatsAppUrl(orderId).catch(() => null);
    return { whatsappUrl };
  });
}

export async function setTracking(orderId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const t = trackingSchema.parse(formToObject(formData));
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      if (order.status === "CANCELLED") throw new AppError("GUARD", "La orden está cancelada.");
      await tx.order.update({
        where: { id: orderId },
        data: {
          carrier: t.carrier ?? null,
          trackingNumber: t.trackingNumber ?? null,
          trackingUrl: t.trackingUrl ?? null,
          estimatedDelivery: t.estimatedDelivery ?? null,
        },
      });
      await audit(tx, {
        actorId: admin.id, action: "order.tracking_updated", entity: "Order", entityId: orderId,
        after: { carrier: t.carrier ?? null, trackingNumber: t.trackingNumber ?? null },
      });
    });
    revalidateOrder(orderId);
  });
}
