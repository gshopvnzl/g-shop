import type { OrderStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { D, EXCLUDED_ITEM_STATUSES } from "@/lib/totals";

export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["QUOTED", "CANCELLED"],
  QUOTED: ["APPROVED", "DRAFT", "CANCELLED"], // DRAFT = revisar la cotización
  APPROVED: ["PURCHASED", "CANCELLED"],
  PURCHASED: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: ["DRAFT"], // reabrir
};

export interface TransitionCtx {
  status: OrderStatus;
  items: { status: string }[];
  total: unknown;
  paidAmount: unknown;
  balanceDue: unknown;
  depositPercent: unknown;
  force?: boolean;
}

export function assertTransition(to: OrderStatus, ctx: TransitionCtx) {
  if (!TRANSITIONS[ctx.status].includes(to)) {
    throw new AppError("INVALID_TRANSITION", `No se puede pasar de ${ctx.status} a ${to}.`);
  }
  const active = ctx.items.filter((i) => !EXCLUDED_ITEM_STATUSES.includes(i.status));

  switch (to) {
    case "QUOTED":
      if (active.length === 0) throw new AppError("GUARD", "La orden no tiene productos activos para cotizar.");
      break;
    case "APPROVED": {
      if (active.length === 0) throw new AppError("GUARD", "No hay productos aprobados en la orden.");
      const required = D(ctx.total).times(D(ctx.depositPercent)).div(100);
      if (!ctx.force && D(ctx.paidAmount).lt(required)) {
        throw new AppError("GUARD", "Aún no se ha cobrado el anticipo requerido. Registra el pago o usa «Forzar».");
      }
      break;
    }
    case "PURCHASED":
      if (active.some((i) => i.status !== "PURCHASED")) {
        throw new AppError("GUARD", "Hay productos sin marcar como comprados (o márcalos «Sin stock»).");
      }
      break;
    case "DELIVERED":
      if (!ctx.force && D(ctx.balanceDue).gt(0)) {
        throw new AppError("GUARD", "La orden tiene saldo pendiente. Cobra el saldo o usa «Forzar».");
      }
      break;
    default:
      break;
  }
}

export function statusTimestamps(to: OrderStatus, now = new Date()): Record<string, Date | null> {
  switch (to) {
    case "QUOTED": return { quoteSentAt: now };
    case "APPROVED": return { approvedAt: now };
    case "PURCHASED": return { purchasedAt: now };
    case "IN_TRANSIT": return { shippedAt: now };
    case "DELIVERED": return { deliveredAt: now };
    case "CANCELLED": return { cancelledAt: now };
    case "DRAFT":
      return { quoteSentAt: null, quoteExpiresAt: null, quoteRespondedAt: null, cancelledAt: null };
    default: return {};
  }
}
