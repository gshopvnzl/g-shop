"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { safe, AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/dal";
import { SESSION_COOKIE } from "@/lib/session";
import { createSession } from "@/lib/auth-session";
import { ROLE_HOME, canAccessPath } from "@/lib/roles";

// Hash ficticio de 12 rondas para igualar el tiempo de respuesta cuando el correo no existe (mitiga enumeración por timing)
const DUMMY_BCRYPT_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO7e1J2z9M9mK8v7h5G6k3W2q1P0r9S8u";

function sanitizeNextPath(raw: string): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || /[\r\n\\]/.test(raw)) return null;
  try {
    const parsed = new URL(raw, "http://local");
    return parsed.origin === "http://local" ? `${parsed.pathname}${parsed.search}${parsed.hash}` : null;
  } catch {
    return null;
  }
}

/** Login único para ADMIN, WAREHOUSE y CLIENT. Redirige a la zona de su rol. */
export async function login(formData: FormData) {
  return safe(async () => {
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const next = String(formData.get("next") ?? "");
    const ip = await getClientIp();
    rateLimit(`login:${ip}`, 10, 60_000);
    rateLimit(`login:${email}`, 5, 60_000);

    const user = await prisma.user.findUnique({ where: { email } });
    // Mismo mensaje y tiempo comparable para "no existe", "inactivo" y "clave incorrecta"
    const fail = new AppError("AUTH", "Correo o contraseña incorrectos.");
    const validUser = !!user && user.isActive && !user.deletedAt && !!user.passwordHash;
    const ok = await bcrypt.compare(password, validUser ? user.passwordHash! : DUMMY_BCRYPT_HASH);
    if (!validUser || !ok) throw fail;

    await createSession({ id: user.id, name: user.name, role: user.role });
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    const candidate = sanitizeNextPath(next);
    const safeNext = candidate && canAccessPath(user.role, candidate) ? candidate : null;
    return { redirectTo: safeNext ?? ROLE_HOME[user.role] };
  });
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
