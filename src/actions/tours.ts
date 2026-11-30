"use server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { ALL_ROLES } from "@/lib/roles";
import { safe } from "@/lib/errors";

const idSchema = z.string().regex(/^[a-z0-9-]{3,40}$/, "Tutorial no válido");

/** Marca un tutorial como visto para el usuario de la sesión (cualquier rol). */
export async function markTourSeen(tourId: string) {
  return safe(async () => {
    const me = await requireRole(ALL_ROLES);
    const id = idSchema.parse(tourId);
    await prisma.user.updateMany({ where: { id: me.id, NOT: { toursSeen: { has: id } } }, data: { toursSeen: { push: id } } });
  });
}

/** «Volver a ver los avisos de bienvenida». */
export async function resetTours() {
  return safe(async () => {
    const me = await requireRole(ALL_ROLES);
    await prisma.user.update({ where: { id: me.id }, data: { toursSeen: [] } });
  });
}
