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
import { formToObject } from "@/lib/validators";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/register-schema";
import { generateToken, hashToken } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/email";
import { resolvePublicAppUrl } from "@/services/access-token.service";
import { audit } from "@/services/audit.service";
import { getSettings } from "@/services/settings.service";

const RESET_TOKEN_TTL_MINUTES = 30;
const RESET_TOKEN_TTL_MS = RESET_TOKEN_TTL_MINUTES * 60_000;
const RESET_REQUEST_NEUTRAL_MSG =
  "Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y spam.";
const RESET_INVALID_MSG = "El enlace de recuperación es inválido o ya venció. Solicita uno nuevo.";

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

/** Solicita un enlace de recuperación de contraseña. Siempre responde igual para evitar enumeración de correos. */
export async function requestPasswordReset(formData: FormData) {
  return safe(async () => {
    const ip = await getClientIp();
    rateLimit(`pwd-reset-req:${ip}`, 5, 15 * 60_000);
    const { email } = forgotPasswordSchema.parse(formToObject(formData));
    rateLimit(`pwd-reset-req:${email}`, 3, 15 * 60_000);

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, isActive: true, deletedAt: true },
    });

    if (!user || !user.isActive || user.deletedAt || !user.email) {
      return { message: RESET_REQUEST_NEUTRAL_MSG };
    }

    const token = generateToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

    await prisma.$transaction(async (tx) => {
      await tx.accessToken.updateMany({
        where: { userId: user.id, purpose: "LOGIN", orderId: null, revokedAt: null, usedAt: null },
        data: { revokedAt: now },
      });
      await tx.accessToken.create({
        data: {
          tokenHash: hashToken(token),
          purpose: "LOGIN",
          userId: user.id,
          expiresAt,
        },
      });
      await audit(tx, {
        actorId: user.id,
        actorType: user.role === "CLIENT" ? "CLIENT" : "ADMIN",
        action: "auth.password_reset_requested",
        entity: "User",
        entityId: user.id,
        ip,
      });
    });

    const [baseUrl, settings] = await Promise.all([resolvePublicAppUrl(), getSettings()]);
    const resetUrl = `${baseUrl}/recuperar/${token}`;
    const mail = await sendPasswordResetEmail({
      to: user.email,
      userName: user.name,
      businessName: settings.businessName,
      resetUrl,
      expiresMinutes: RESET_TOKEN_TTL_MINUTES,
    });
    if (!mail.sent) {
      console.error("[password-reset] No se pudo enviar el correo:", mail.error);
    }

    return { message: RESET_REQUEST_NEUTRAL_MSG };
  });
}

/** Confirma el cambio de contraseña usando un token válido de un solo uso. */
export async function resetPassword(formData: FormData) {
  return safe(async () => {
    const ip = await getClientIp();
    rateLimit(`pwd-reset-confirm:${ip}`, 10, 15 * 60_000);
    const d = resetPasswordSchema.parse(formToObject(formData));

    const tokenHash = hashToken(d.token);
    const now = new Date();
    const passwordHash = await bcrypt.hash(d.newPassword, 12);

    await prisma.$transaction(async (tx) => {
      const record = await tx.accessToken.findUnique({
        where: { tokenHash },
        select: { id: true, purpose: true, orderId: true, userId: true, expiresAt: true, revokedAt: true, usedAt: true },
      });

      if (
        !record ||
        record.purpose !== "LOGIN" ||
        record.orderId !== null ||
        !record.userId ||
        record.revokedAt ||
        record.usedAt ||
        record.expiresAt <= now
      ) {
        throw new AppError("AUTH", RESET_INVALID_MSG);
      }

      const user = await tx.user.findUnique({
        where: { id: record.userId },
        select: { id: true, role: true, isActive: true, deletedAt: true },
      });

      if (!user || !user.isActive || user.deletedAt) {
        throw new AppError("AUTH", RESET_INVALID_MSG);
      }

      const consumed = await tx.accessToken.updateMany({
        where: { id: record.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now, lastUsedAt: now, useCount: { increment: 1 } },
      });
      if (consumed.count !== 1) {
        throw new AppError("AUTH", RESET_INVALID_MSG);
      }

      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.accessToken.updateMany({
        where: { userId: user.id, purpose: "LOGIN", orderId: null, usedAt: null, revokedAt: null },
        data: { revokedAt: now },
      });

      await audit(tx, {
        actorId: user.id,
        actorType: user.role === "CLIENT" ? "CLIENT" : "ADMIN",
        action: "auth.password_reset",
        entity: "User",
        entityId: user.id,
        ip,
      });
    });

    return { redirectTo: "/login?reset=1" };
  });
}
