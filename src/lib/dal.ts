// Data Access Layer: ÚNICA puerta de autorización. El middleware solo es un filtro grueso.
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import type { Role } from "@prisma/client";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? verifySession(token) : null;
});

/** Para Server Actions / route handlers: lanza AppError si no es admin activo. */
export const requireAdmin = cache(async () => {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") throw new AppError("FORBIDDEN", "No autorizado");
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, role: true, isActive: true, deletedAt: true },
  });
  if (!user || user.role !== "ADMIN" || !user.isActive || user.deletedAt) {
    throw new AppError("FORBIDDEN", "No autorizado");
  }
  return user;
});

/** Para páginas/layouts: redirige a /login si no hay admin. */
export async function requireAdminPage() {
  try {
    return await requireAdmin();
  } catch {
    redirect("/login");
  }
}

/**
 * Valida el rol contra la BASE DE DATOS en cada llamada (no solo contra el JWT):
 * si degradas o desactivas a un empleado, pierde el acceso al instante aunque su cookie siga vigente.
 * Pasa las constantes de lib/roles.ts (ADMIN_ROLES, WAREHOUSE_ROLES, CLIENT_ROLES).
 */
export const requireRole = cache(async (allowed: Role[]) => {
  const session = await getSession();
  if (!session) throw new AppError("FORBIDDEN", "No autorizado");
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, role: true, isActive: true, deletedAt: true },
  });
  if (!user || !user.isActive || user.deletedAt || !allowed.includes(user.role)) {
    throw new AppError("FORBIDDEN", "No autorizado");
  }
  return user;
});

/** Para páginas/layouts: redirige a /login si el rol no corresponde. */
export async function requireRolePage(allowed: Role[]) {
  try {
    return await requireRole(allowed);
  } catch {
    redirect("/login");
  }
}

export async function getClientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "local";
}
