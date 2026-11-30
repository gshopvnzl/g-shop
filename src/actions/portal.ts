"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AppError, safe } from "@/lib/errors";
import { quoteDecisionsSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/dal";
import { findOrderByToken } from "@/services/access-token.service";
import { recalcOrderTotals } from "@/services/order-totals";
import { audit } from "@/services/audit.service";

/** El cliente (autenticado SOLO por su token) aprueba/rechaza ítems de una cotización abierta. */
export async function respondToQuote(token: string, decisionsInput: unknown) {
  return safe(async () => {
    const ip = await getClientIp();
    rateLimit(`quote:${ip}`, 20, 60_000);
    const decisions = quoteDecisionsSchema.parse(decisionsInput);
    const { order, tokenId } = await findOrderByToken(token);

    await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
      if (fresh.status !== "QUOTED") throw new AppError("GUARD", "Esta cotización ya no está abierta.");
      if (fresh.quoteExpiresAt && fresh.quoteExpiresAt < new Date()) {
        throw new AppError("GUARD", "La cotización venció. Pide a tu Personal Shopper que la renueve.");
      }
      for (const d of decisions) {
        // updateMany con orderId: imposible tocar ítems de otra orden (anti-IDOR)
        await tx.orderItem.updateMany({
          where: { id: d.itemId, orderId: order.id },
          data: { status: d.approve ? "APPROVED" : "REJECTED", rejectionReason: d.approve ? null : d.reason ?? null },
        });
      }
      await tx.order.update({ where: { id: order.id }, data: { quoteRespondedAt: new Date(), version: { increment: 1 } } });
      await recalcOrderTotals(tx, order.id); // los rechazados dejan de sumar
      await audit(tx, {
        actorType: "CLIENT_TOKEN",
        action: "quote.responded",
        entity: "Order",
        entityId: order.id,
        after: { decisions, tokenId },
        ip,
      });
    });

    revalidatePath(`/admin/orders/${order.id}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
  });
}
