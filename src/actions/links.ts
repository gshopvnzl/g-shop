"use server";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { createOrderLink } from "@/services/access-token.service";
import { buildStatusWhatsAppUrl } from "@/services/whatsapp.service";

export async function getWhatsAppLink(orderId: string) {
  return safe(async () => {
    await requireAdmin();
    const url = await buildStatusWhatsAppUrl(orderId);
    if (!url) throw new AppError("VALIDATION", "El cliente no tiene teléfono ni WhatsApp registrado.");
    return { url };
  });
}

export async function createPortalLink(orderId: string) {
  return safe(async () => {
    await requireAdmin();
    const url = await createOrderLink(orderId);
    return { url };
  });
}
