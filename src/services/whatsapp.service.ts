import { prisma } from "@/lib/prisma";
import { STATUS_LABEL, DEFAULT_TEMPLATES } from "@/lib/constants";
import { buildWaLink, renderTemplate } from "@/lib/whatsapp";
import { createOrderLink } from "@/services/access-token.service";

/** Construye el enlace wa.me con el mensaje del estado actual. Devuelve null si el cliente no tiene teléfono. */
export async function buildStatusWhatsAppUrl(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      number: true,
      status: true,
      client: { select: { name: true, phone: true, profile: { select: { whatsapp: true } } } },
    },
  });
  if (!order) return null;
  const phone = order.client.profile?.whatsapp || order.client.phone;
  if (!phone) return null;

  const tpl = await prisma.messageTemplate.findUnique({ where: { status: order.status } });
  const link = await createOrderLink(orderId);
  const text = renderTemplate(tpl?.isActive ? tpl.body : DEFAULT_TEMPLATES[order.status], {
    nombre: order.client.name.split(" ")[0] ?? order.client.name,
    numero: String(order.number),
    estado: STATUS_LABEL[order.status],
    link,
  });
  return buildWaLink(phone, text);
}
