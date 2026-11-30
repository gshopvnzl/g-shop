"use server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { formToObject } from "@/lib/validators";
import { staffSchema } from "@/lib/register-schema";
import { audit } from "@/services/audit.service";

/** Solo el ADMIN crea empleados de bodega. El rol está fijo en el servidor. */
export async function createWarehouseUser(formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const d = staffSchema.parse(formToObject(formData));
    try {
      await prisma.$transaction(async (tx) => {
        const u = await tx.user.create({
          data: {
            firstName: d.firstName,
            lastName: d.lastName,
            name: `${d.firstName} ${d.lastName}`,
            email: d.email,
            passwordHash: await bcrypt.hash(d.password, 12),
            role: "WAREHOUSE",
            warehouseOrigin: d.warehouseOrigin ?? null,
          },
        });
        await audit(tx, {
          actorId: admin.id,
          action: "staff.created",
          entity: "User",
          entityId: u.id,
          after: { role: "WAREHOUSE", warehouseOrigin: d.warehouseOrigin ?? null },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ya existe un usuario con ese correo.");
      }
      throw e;
    }
    revalidatePath("/admin/users");
  });
}

export async function updateWarehouseUserOrigin(userId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const raw = formData.get("warehouseOrigin");
    const warehouseOrigin =
      typeof raw === "string" && raw.trim() !== ""
        ? z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,24}$/, "Bodega no válida").parse(raw)
        : null;

    const u = await prisma.user.findFirst({ where: { id: userId, role: "WAREHOUSE" } });
    if (!u) throw new AppError("NOT_FOUND", "Empleado no encontrado.");

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { warehouseOrigin } });
      await audit(tx, {
        actorId: admin.id,
        action: "staff.origin_updated",
        entity: "User",
        entityId: userId,
        after: { warehouseOrigin },
      });
    });
    revalidatePath("/admin/users");
    revalidatePath("/bodega");
  });
}

export async function toggleWarehouseUser(userId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const u = await prisma.user.findFirst({ where: { id: userId, role: "WAREHOUSE" } });
    if (!u) throw new AppError("NOT_FOUND", "Empleado no encontrado.");
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { isActive: !u.isActive } });
      await audit(tx, { actorId: admin.id, action: u.isActive ? "staff.deactivated" : "staff.activated", entity: "User", entityId: userId });
    });
    revalidatePath("/admin/users");
  });
}

export async function resetWarehousePassword(userId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const password = z.string().min(8, "Mínimo 8 caracteres").max(100).parse(formData.get("password"));
    const u = await prisma.user.findFirst({ where: { id: userId, role: "WAREHOUSE" } });
    if (!u) throw new AppError("NOT_FOUND", "Empleado no encontrado.");
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(password, 12) } });
      await audit(tx, { actorId: admin.id, action: "staff.password_reset", entity: "User", entityId: userId });
    });
    revalidatePath("/admin/users");
  });
}
