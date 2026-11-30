"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { itemSchema, itemStatusEnum, formToObject } from "@/lib/validators";
import { recalcOrderTotals } from "@/services/order-totals";
import { audit } from "@/services/audit.service";
import { removeFile, STORAGE_KEY_RE, STORAGE_URL_RE } from "@/lib/storage";

const revalidate = (orderId: string) => {
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
};

async function assertDraft(orderId: string, tx = prisma) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } });
  if (order.status !== "DRAFT") {
    throw new AppError("GUARD", "Solo puedes editar productos en borrador. Devuelve la orden a «Borrador» para modificarla.");
  }
}

const toItemData = (it: z.infer<typeof itemSchema>) => ({
  title: it.title,
  productUrl: it.productUrl ?? null,
  store: it.store ?? null,
  size: it.size ?? null,
  color: it.color ?? null,
  variant: it.variant ?? null,
  quantity: it.quantity,
  unitPrice: it.unitPrice,
  notes: it.notes ?? null,
});

export async function addItem(orderId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const it = itemSchema.parse(formToObject(formData));
    await prisma.$transaction(async (tx) => {
      await assertDraft(orderId, tx as typeof prisma);
      const last = await tx.orderItem.aggregate({ where: { orderId }, _max: { position: true } });
      const created = await tx.orderItem.create({
        data: { orderId, position: (last._max.position ?? -1) + 1, ...toItemData(it) },
      });
      await tx.order.update({ where: { id: orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, orderId);
      await audit(tx, { actorId: admin.id, action: "item.created", entity: "OrderItem", entityId: created.id, after: { orderId, title: it.title } });
    });
    revalidate(orderId);
  });
}

export async function updateItem(itemId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const it = itemSchema.parse(formToObject(formData));
    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId } });
    await prisma.$transaction(async (tx) => {
      await assertDraft(item.orderId, tx as typeof prisma);
      await tx.orderItem.update({ where: { id: itemId }, data: toItemData(it) });
      await tx.order.update({ where: { id: item.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, item.orderId);
      await audit(tx, { actorId: admin.id, action: "item.updated", entity: "OrderItem", entityId: itemId });
    });
    revalidate(item.orderId);
  });
}

export async function deleteItem(itemId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { images: true } });
    await prisma.$transaction(async (tx) => {
      await assertDraft(item.orderId, tx as typeof prisma);
      await tx.orderItem.delete({ where: { id: itemId } });
      await tx.order.update({ where: { id: item.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, item.orderId);
      await audit(tx, { actorId: admin.id, action: "item.deleted", entity: "OrderItem", entityId: itemId, before: { title: item.title } });
    });
    await Promise.all(item.images.map((i) => removeFile(i.fileKey)));
    revalidate(item.orderId);
  });
}

/** Estados que el shopper puede fijar a mano: comprado / sin stock (y revertir a aprobado). */
export async function setItemStatus(itemId: string, status: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const next = itemStatusEnum.parse(status);
    if (!["PURCHASED", "UNAVAILABLE", "APPROVED"].includes(next)) throw new AppError("VALIDATION", "Estado no permitido.");
    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { order: { select: { status: true } } } });
    if (!["APPROVED", "PURCHASED"].includes(item.order.status)) {
      throw new AppError("GUARD", "Solo puedes marcar compras cuando la orden está Aprobada o Comprada.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.orderItem.update({
        where: { id: itemId },
        data: { status: next, purchasedAt: next === "PURCHASED" ? new Date() : null },
      });
      await tx.order.update({ where: { id: item.orderId }, data: { version: { increment: 1 } } });
      await recalcOrderTotals(tx, item.orderId); // «Sin stock» deja de sumar
      await audit(tx, { actorId: admin.id, action: "item.status_changed", entity: "OrderItem", entityId: itemId, after: { status: next } });
    });
    revalidate(item.orderId);
  });
}

const imageSchema = z.object({
  url: z.string().regex(STORAGE_URL_RE, "URL de imagen no válida"),
  key: z.string().regex(STORAGE_KEY_RE, "Clave de imagen no válida"),
});

export async function addItemImage(itemId: string, input: unknown) {
  return safe(async () => {
    const admin = await requireAdmin();
    const { url, key } = imageSchema.parse(input);
    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { images: true, order: { select: { status: true } } } });
    if (item.order.status === "CANCELLED") throw new AppError("GUARD", "La orden está cancelada.");
    const used = new Set(item.images.map((i) => i.position));
    const position = [0, 1, 2].find((p) => !used.has(p));
    if (position === undefined) {
      await removeFile(key);
      throw new AppError("VALIDATION", "Cada producto admite máximo 3 fotos.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.itemImage.create({ data: { itemId, position, url, fileKey: key } });
      await audit(tx, { actorId: admin.id, action: "item.image_added", entity: "OrderItem", entityId: itemId });
    });
    revalidate(item.orderId);
  });
}

export async function deleteItemImage(imageId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const img = await prisma.itemImage.findUniqueOrThrow({ where: { id: imageId }, include: { item: { select: { orderId: true } } } });
    await prisma.$transaction(async (tx) => {
      await tx.itemImage.delete({ where: { id: imageId } });
      await audit(tx, { actorId: admin.id, action: "item.image_deleted", entity: "ItemImage", entityId: imageId });
    });
    await removeFile(img.fileKey);
    revalidate(img.item.orderId);
  });
}
