"use server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { AppError, safe } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { CLIENT_ROLES } from "@/lib/roles";
import { formToObject } from "@/lib/validators";
import { passwordChangeSchema, profileSchema } from "@/lib/register-schema";
import { clientPreAlertSchema } from "@/lib/package-schema";
import { STORAGE_KEY_RE, STORAGE_URL_RE } from "@/lib/storage";
import { z } from "zod";
import { audit } from "@/services/audit.service";
import { getSettings } from "@/services/settings.service";

/** El cliente edita SUS datos. Siempre se opera sobre el usuario de la sesión, nunca sobre un id recibido. */
export async function updateMyProfile(formData: FormData) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    const d = profileSchema.parse(formToObject(formData));

    const current = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { email: true, passwordHash: true } });
    if (d.email !== current.email) {
      // Cambiar el correo cambia el acceso a la cuenta: se pide la contraseña actual
      rateLimit(`profile-email:${me.id}`, 5, 10 * 60_000);
      if (!d.currentPassword || !current.passwordHash || !(await bcrypt.compare(d.currentPassword, current.passwordHash))) {
        throw new AppError("AUTH", "Para cambiar tu correo escribe tu contraseña actual (y que sea correcta).");
      }
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: me.id },
          data: {
            firstName: d.firstName,
            lastName: d.lastName,
            name: `${d.firstName} ${d.lastName}`,
            email: d.email,
            phone: d.phone,
            profile: { update: { addressLine1: d.address, state: d.state, city: d.city, whatsapp: d.phone } },
          },
        });
        await audit(tx, { actorId: me.id, actorType: "CLIENT", action: "client.profile_updated", entity: "User", entityId: me.id });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ese correo ya está en uso por otra cuenta.");
      }
      throw e;
    }
    revalidatePath("/portal");
  });
}

export async function changeMyPassword(formData: FormData) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`pwd:${me.id}`, 5, 10 * 60_000);
    const d = passwordChangeSchema.parse(formToObject(formData));
    const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
    if (!u.passwordHash || !(await bcrypt.compare(d.currentPassword, u.passwordHash))) {
      throw new AppError("AUTH", "La contraseña actual no es correcta.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(d.newPassword, 12) } });
      await audit(tx, { actorId: me.id, actorType: "CLIENT", action: "client.password_changed", entity: "User", entityId: me.id });
    });
  });
}

/** Pre-alerta interna creada por el cliente desde su portal. */
export async function createPreAlert(formData: FormData) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`pre-alert:${me.id}`, 30, 10 * 60_000);
    const d = clientPreAlertSchema.parse(formToObject(formData));
    const origin = d.origin ?? (await getSettings()).defaultPackageOrigin;

    try {
      const pkg = await prisma.$transaction(async (tx) => {
        const existing = await tx.package.findUnique({
          where: { clientId_trackingCode: { clientId: me.id, trackingCode: d.trackingCode } },
          select: { id: true, status: true },
        });
        if (existing) {
          throw new AppError(
            "DUPLICATE",
            existing.status === "PRE_ALERT"
              ? "Ya tienes una pre-alerta registrada con ese número de seguimiento."
              : "Ese número de seguimiento ya fue registrado en bodega para tu cuenta.",
          );
        }

        const created = await tx.package.create({
          data: {
            clientId: me.id,
            trackingCode: d.trackingCode,
            store: d.store ?? null,
            packageCount: d.packageCount,
            description: d.description ?? null,
            weightKg: d.weightKg ?? null,
            lengthCm: d.lengthCm ?? null,
            widthCm: d.widthCm ?? null,
            heightCm: d.heightCm ?? null,
            origin,
            shipmentType: d.shipmentType,
            status: "PRE_ALERT",
            receivedAt: null,
            receivedById: null,
            history: {
              create: {
                fromStatus: null,
                toStatus: "PRE_ALERT",
                changedById: me.id,
                note: "Pre-alerta registrada por el cliente",
              },
            },
          },
          select: { id: true, trackingCode: true, store: true, packageCount: true },
        });

        await audit(tx, {
          actorId: me.id,
          actorType: "CLIENT",
          action: "package.pre_alerted",
          entity: "Package",
          entityId: created.id,
          after: {
            trackingCode: created.trackingCode,
            store: created.store,
            packageCount: created.packageCount,
            origin,
            shipmentType: d.shipmentType,
          },
        });
        return created;
      });

      revalidatePath("/portal");
      revalidatePath("/admin");
      revalidatePath("/admin/packages");
      revalidatePath("/bodega");
      revalidatePath("/bodega/paquetes");
      revalidatePath(`/bodega/clientes/${me.id}`);
      return pkg;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ya tienes una pre-alerta o paquete con ese número de seguimiento.");
      }
      throw e;
    }
  });
}

/** El cliente edita una pre-alerta propia mientras siga en estado PRE_ALERT (Por recibir). */
export async function updateMyPreAlert(packageId: string, formData: FormData) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`pre-alert-edit:${me.id}`, 30, 10 * 60_000);
    const d = clientPreAlertSchema.parse(formToObject(formData));

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const pkg = await tx.package.findFirst({
          where: { id: packageId, clientId: me.id },
          select: { id: true, status: true, trackingCode: true, origin: true },
        });
        if (!pkg) throw new AppError("NOT_FOUND", "Pre-alerta no encontrada.");
        if (pkg.status !== "PRE_ALERT") {
          throw new AppError("GUARD", "Esta pre-alerta ya fue recibida en bodega y no se puede editar.");
        }
        const origin = d.origin ?? pkg.origin;
        const row = await tx.package.update({
          where: { id: pkg.id },
          data: {
            trackingCode: d.trackingCode,
            store: d.store ?? null,
            packageCount: d.packageCount,
            description: d.description ?? null,
            weightKg: d.weightKg ?? null,
            lengthCm: d.lengthCm ?? null,
            widthCm: d.widthCm ?? null,
            heightCm: d.heightCm ?? null,
            origin,
            shipmentType: d.shipmentType,
          },
          select: { id: true, trackingCode: true, store: true, packageCount: true },
        });
        await audit(tx, {
          actorId: me.id,
          actorType: "CLIENT",
          action: "package.pre_alert_updated",
          entity: "Package",
          entityId: pkg.id,
          before: { trackingCode: pkg.trackingCode, origin: pkg.origin },
          after: { trackingCode: row.trackingCode, store: row.store, packageCount: row.packageCount, origin },
        });
        return row;
      });

      revalidatePath("/portal");
      revalidatePath(`/portal/paquetes/${packageId}`);
      revalidatePath("/admin");
      revalidatePath("/admin/packages");
      revalidatePath("/bodega");
      revalidatePath("/bodega/paquetes");
      revalidatePath(`/bodega/clientes/${me.id}`);
      return updated;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("DUPLICATE", "Ya tienes otra pre-alerta o paquete con ese número de seguimiento.");
      }
      throw e;
    }
  });
}

/** El cliente cancela/elimina una pre-alerta propia mientras siga en estado PRE_ALERT (Por recibir). */
export async function deleteMyPreAlert(packageId: string) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`pre-alert-del:${me.id}`, 30, 10 * 60_000);

    const removed = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.findFirst({
        where: { id: packageId, clientId: me.id },
        select: { id: true, status: true, trackingCode: true, store: true },
      });
      if (!pkg) throw new AppError("NOT_FOUND", "Pre-alerta no encontrada.");
      if (pkg.status !== "PRE_ALERT") {
        throw new AppError("GUARD", "Esta pre-alerta ya fue recibida en bodega y no se puede eliminar.");
      }
      await tx.packageStatusHistory.deleteMany({ where: { packageId: pkg.id } });
      await tx.package.delete({ where: { id: pkg.id } });
      await audit(tx, {
        actorId: me.id,
        actorType: "CLIENT",
        action: "package.pre_alert_deleted",
        entity: "Package",
        entityId: pkg.id,
        before: { trackingCode: pkg.trackingCode, store: pkg.store },
      });
      return { trackingCode: pkg.trackingCode };
    });

    revalidatePath("/portal");
    revalidatePath("/admin");
    revalidatePath("/admin/packages");
    revalidatePath("/bodega");
    revalidatePath("/bodega/paquetes");
    revalidatePath(`/bodega/clientes/${me.id}`);
    return removed;
  });
}

const proofSchema = z.object({
  packageIds: z.array(z.string().min(1)).min(1, "Selecciona al menos un paquete").max(50),
  proofUrl: z.string().trim().regex(STORAGE_URL_RE, "Comprobante no válido"),
  proofKey: z.string().trim().regex(STORAGE_KEY_RE, "Clave de comprobante no válida"),
  note: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(240).optional()),
});

/** El cliente sube su comprobante de pago para uno o varios paquetes pendientes desde el Portal. */
export async function submitPackagePaymentProof(input: {
  packageIds: string[];
  proofUrl: string;
  proofKey: string;
  note?: string;
}) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`pay-proof:${me.id}`, 15, 10 * 60_000);
    const parsed = proofSchema.parse(input);

    const updatedCount = await prisma.$transaction(async (tx) => {
      // Anti-IDOR: solo actualiza paquetes ya recibidos que pertenezcan al cliente autenticado y no estén pagados
      const own = await tx.package.findMany({
        where: {
          id: { in: parsed.packageIds },
          clientId: me.id,
          status: { not: "PRE_ALERT" },
          paymentStatus: { not: "PAID" },
        },
        select: { id: true, trackingCode: true },
      });
      if (own.length === 0) {
        throw new AppError("NOT_FOUND", "No hay paquetes pendientes por pagar en tu selección.");
      }

      await tx.package.updateMany({
        where: { id: { in: own.map((o) => o.id) } },
        data: {
          paymentStatus: "PROOF_SENT",
          paymentProofUrl: parsed.proofUrl,
          paymentProofKey: parsed.proofKey,
          paymentProofNote: parsed.note ?? null,
          paymentSubmittedAt: new Date(),
        },
      });

      await audit(tx, {
        actorId: me.id,
        actorType: "CLIENT",
        action: "package.payment_proof_submitted",
        entity: "Package",
        entityId: own[0].id,
        after: { count: own.length, trackings: own.map((o) => o.trackingCode), note: parsed.note ?? null },
      });

      return own.length;
    });

    revalidatePath("/portal");
    revalidatePath("/portal/paquetes/[packageId]", "page");
    revalidatePath("/admin");
    revalidatePath("/admin/payments");
    revalidatePath("/admin/packages");
    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${me.id}`);
    revalidatePath("/bodega/paquetes");
    return { count: updatedCount };
  });
}

const deliveryRequestSchema = z.object({
  packageIds: z.array(z.string().min(1)).min(1, "Selecciona al menos un paquete").max(50),
  method: z.enum(["PICKUP", "DELIVERY", "NATIONAL_SHIPPING"]),
  agency: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(80).optional()),
  address: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(300).optional()),
  notes: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(300).optional()),
});

/** El cliente elige cómo desea retirar/recibir sus paquetes activos (Retiro en almacén, Delivery o Envío nacional). */
export async function requestPackageDelivery(input: {
  packageIds: string[];
  method: "PICKUP" | "DELIVERY" | "NATIONAL_SHIPPING";
  agency?: string;
  address?: string;
  notes?: string;
}) {
  return safe(async () => {
    const me = await requireRole(CLIENT_ROLES);
    rateLimit(`delivery-req:${me.id}`, 20, 10 * 60_000);
    const parsed = deliveryRequestSchema.parse(input);

    if (parsed.method === "NATIONAL_SHIPPING" && !parsed.agency) {
      throw new AppError("VALIDATION", "Indica la agencia de envío nacional (MRW, Zoom, Tealca, Domesa…).");
    }
    if ((parsed.method === "DELIVERY" || parsed.method === "NATIONAL_SHIPPING") && !parsed.address) {
      throw new AppError("VALIDATION", "Indica la dirección exacta de entrega o la oficina/ciudad de destino.");
    }

    const updatedCount = await prisma.$transaction(async (tx) => {
      // Anti-IDOR: solo paquetes activos propios que ya no sean pre-alerta ni estén entregados
      const own = await tx.package.findMany({
        where: {
          id: { in: parsed.packageIds },
          clientId: me.id,
          status: { notIn: ["PRE_ALERT", "DELIVERED"] },
        },
        select: { id: true, trackingCode: true },
      });
      if (own.length === 0) {
        throw new AppError("NOT_FOUND", "No hay paquetes activos disponibles para coordinar entrega.");
      }

      await tx.package.updateMany({
        where: { id: { in: own.map((o) => o.id) } },
        data: {
          deliveryMethod: parsed.method,
          deliveryStatus: "REQUESTED",
          deliveryAgency: parsed.method === "PICKUP" ? null : parsed.agency ?? null,
          deliveryAddress: parsed.method === "PICKUP" ? null : parsed.address ?? null,
          deliveryNotes: parsed.notes ?? null,
          deliveryRequestedAt: new Date(),
        },
      });

      await audit(tx, {
        actorId: me.id,
        actorType: "CLIENT",
        action: "package.delivery_requested",
        entity: "Package",
        entityId: own[0].id,
        after: {
          count: own.length,
          method: parsed.method,
          agency: parsed.agency ?? null,
          trackings: own.map((o) => o.trackingCode),
        },
      });

      return own.length;
    });

    revalidatePath("/portal");
    revalidatePath("/portal/paquetes/[packageId]", "page");
    revalidatePath("/admin");
    revalidatePath("/admin/packages");
    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${me.id}`);
    revalidatePath("/bodega/paquetes");
    return { count: updatedCount, method: parsed.method };
  });
}
