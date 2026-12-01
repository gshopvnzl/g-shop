"use server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { clientSchema, formToObject } from "@/lib/validators";
import { nextClientCode } from "@/lib/client-code";
import { audit } from "@/services/audit.service";

function toData(input: ReturnType<typeof clientSchema.parse>) {
  const sizes = { top: input.sizeTop ?? null, bottom: input.sizeBottom ?? null, shoe: input.sizeShoe ?? null };
  const hasSizes = Object.values(sizes).some(Boolean);
  return {
    user: {
      firstName: input.firstName,
      lastName: input.lastName,
      name: `${input.firstName} ${input.lastName}`,
      email: input.email ?? null,
      phone: input.phone ?? null,
    },
    profile: {
      nationalId: input.nationalId ?? null,
      whatsapp: input.whatsapp ?? null,
      instagram: input.instagram ?? null,
      addressLine1: input.addressLine1 ?? null,
      addressLine2: input.addressLine2 ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      country: input.country ?? null,
      postalCode: input.postalCode ?? null,
      deliveryNotes: input.deliveryNotes ?? null,
      stylePreferences: input.stylePreferences ?? null,
      internalNotes: input.internalNotes ?? null,
      sizes: hasSizes ? sizes : undefined,
    },
  };
}

async function assertUnique(email: string | undefined, nationalId: string | undefined, exceptId?: string) {
  if (email) {
    const other = await prisma.user.findUnique({ where: { email } });
    if (other && other.id !== exceptId) throw new AppError("VALIDATION", "Ya existe un usuario con ese correo.");
  }
  if (nationalId) {
    const other = await prisma.clientProfile.findUnique({ where: { nationalId } });
    if (other && other.userId !== exceptId) throw new AppError("VALIDATION", "Ya existe un cliente con esa cédula.");
  }
}

const dupMessage = "Ya existe un cliente con ese correo o cédula.";

export async function createClient(formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const parsed = clientSchema.parse(formToObject(formData));
    if (!parsed.nationalId) throw new AppError("VALIDATION", "La cédula de identidad es obligatoria.");
    await assertUnique(parsed.email, parsed.nationalId);
    const { user, profile } = toData(parsed);
    try {
      const created = await prisma.$transaction(async (tx) => {
        const { clientNumber, clientCode } = await nextClientCode(tx, parsed.country);
        const c = await tx.user.create({
          data: { ...user, role: "CLIENT", profile: { create: { ...profile, clientNumber, clientCode } } },
        });
        await audit(tx, { actorId: admin.id, action: "client.created", entity: "User", entityId: c.id, after: { clientCode } });
        return c;
      });
      revalidatePath("/admin/clients");
      revalidatePath("/admin");
      return { redirectTo: `/admin/clients/${created.id}` };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("DUPLICATE", dupMessage);
      throw e;
    }
  });
}

export async function updateClient(clientId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const parsed = clientSchema.parse(formToObject(formData));
    await assertUnique(parsed.email, parsed.nationalId, clientId);
    const { user, profile } = toData(parsed);
    try {
      await prisma.$transaction(async (tx) => {
        const exists = await tx.user.findFirst({ where: { id: clientId, role: "CLIENT", deletedAt: null }, include: { profile: true } });
        if (!exists) throw new AppError("NOT_FOUND", "Cliente no encontrado.");
        if (exists.profile) {
          await tx.user.update({ where: { id: clientId }, data: { ...user, profile: { update: profile } } });
        } else {
          // Cliente antiguo sin perfil: se le asigna código ahora
          const { clientNumber, clientCode } = await nextClientCode(tx, parsed.country);
          await tx.user.update({ where: { id: clientId }, data: { ...user, profile: { create: { ...profile, clientNumber, clientCode } } } });
        }
        await audit(tx, { actorId: admin.id, action: "client.updated", entity: "User", entityId: clientId });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("DUPLICATE", dupMessage);
      throw e;
    }
    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${clientId}`);
  });
}

export async function archiveClient(clientId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({ where: { id: clientId, role: "CLIENT", deletedAt: null }, select: { id: true } });
      if (!target) throw new AppError("NOT_FOUND", "Cliente no encontrado.");
      await tx.user.update({ where: { id: target.id }, data: { deletedAt: new Date(), isActive: false } });
      await audit(tx, { actorId: admin.id, action: "client.archived", entity: "User", entityId: target.id });
    });
    revalidatePath("/admin/clients");
    return { redirectTo: "/admin/clients" };
  });
}

export async function resetClientPassword(clientId: string, formData: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const rawPassword = String(formData.get("password") ?? "");
    const rawConfirm = formData.get("confirmPassword");
    const password = z
      .string()
      .min(8, "La nueva contraseña debe tener al menos 8 caracteres.")
      .max(100, "La contraseña es demasiado larga.")
      .parse(rawPassword);

    if (typeof rawConfirm === "string" && rawConfirm !== password) {
      throw new AppError("VALIDATION", "Las contraseñas no coinciden.");
    }

    const target = await prisma.user.findFirst({
      where: { id: clientId, role: "CLIENT", deletedAt: null },
      select: { id: true, email: true },
    });
    if (!target) throw new AppError("NOT_FOUND", "Cliente no encontrado.");
    if (!target.email) {
      throw new AppError("VALIDATION", "Guarda primero un correo electrónico en la ficha del cliente para que pueda iniciar sesión.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: target.id }, data: { passwordHash } });
      await audit(tx, { actorId: admin.id, action: "client.password_reset", entity: "User", entityId: target.id });
    });

    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${target.id}`);
  });
}

/** Asigna o limpia tarifas preferenciales permanentes por bodega para un cliente (solo ADMIN). */
export async function saveClientPreferentialRates(clientId: string, rawRates: Record<string, string>) {
  return safe(async () => {
    const admin = await requireAdmin();
    const cleaned: Record<string, string> = {};

    for (const [rawCode, rawVal] of Object.entries(rawRates ?? {})) {
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9_]{2,24}$/.test(code)) continue;
      const str = String(rawVal ?? "").trim().replace(",", ".");
      if (!str) continue;
      const num = Number(str);
      if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) {
        throw new AppError("VALIDATION", `La tarifa preferencial para ${code} debe ser un número mayor a 0.`);
      }
      cleaned[code] = num.toFixed(2);
    }

    const target = await prisma.user.findFirst({
      where: { id: clientId, role: "CLIENT", deletedAt: null },
      select: { id: true, profile: { select: { id: true } } },
    });
    if (!target || !target.profile) throw new AppError("NOT_FOUND", "Cliente no encontrado.");

    const valueToSave = Object.keys(cleaned).length > 0 ? cleaned : Prisma.DbNull;

    await prisma.$transaction(async (tx) => {
      await tx.clientProfile.update({
        where: { id: target.profile!.id },
        data: { preferentialRates: valueToSave },
      });
      await audit(tx, {
        actorId: admin.id,
        action: "client.preferential_rates_updated",
        entity: "ClientProfile",
        entityId: target.profile!.id,
        after: { clientId: target.id, preferentialRates: cleaned },
      });
    });

    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${target.id}`);
    revalidatePath("/admin/packages");
    revalidatePath("/admin/payments");
    revalidatePath("/portal");
    revalidatePath("/portal/paquetes/[packageId]", "page");
    revalidatePath("/bodega/paquetes");
    return { preferentialRates: cleaned };
  });
}
