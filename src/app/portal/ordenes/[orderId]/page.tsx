import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { rateLimit } from "@/lib/rate-limit";
import { createOrderAccessToken } from "@/services/access-token.service";

export const dynamic = "force-dynamic";

/**
 * Desde /portal («Orden #10») lleva al detalle de la orden y su cotización. La orden se muestra con la misma
 * vista de seguimiento (/o/<token>): tras comprobar que la orden es del cliente de la SESIÓN, se genera un enlace
 * corto (1 día) y se redirige. Nunca se acepta un id de otro cliente.
 */
export default async function PortalOrderRedirect(props: { params: Promise<{ orderId: string }> }) {
  const me = await requireRolePage(CLIENT_ROLES);
  const { orderId } = await props.params;
  const order = await prisma.order.findFirst({ where: { id: orderId, clientId: me.id }, select: { id: true } });
  if (!order) notFound();
  try {
    rateLimit(`order-open:${me.id}`, 30, 60_000);
  } catch {
    redirect("/portal");
  }
  const token = await createOrderAccessToken(order.id, 1);
  redirect(`/o/${token}`);
}
