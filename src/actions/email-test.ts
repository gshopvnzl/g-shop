"use server";
import { z } from "zod";
import { requireRole } from "@/lib/dal";
import { AppError } from "@/lib/errors";
import { sendTestEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/services/settings.service";

export async function sendDiagnosticEmail(rawEmail: string) {
  const admin = await requireRole(["ADMIN"]);
  try {
    rateLimit(`email-test:${admin.id}`, 10, 10 * 60_000);
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof AppError ? e.message : "Demasiados intentos seguidos. Espera unos minutos.",
    };
  }
  const parsed = z.string().trim().email("Escribe un correo electrónico válido.").safeParse(rawEmail);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Correo no válido" };
  }
  const settings = await getSettings();
  const res = await sendTestEmail(parsed.data, settings.businessName);
  if (!res.sent) {
    return { ok: false as const, error: res.error };
  }
  return {
    ok: true as const,
    message: `Correo de prueba enviado a ${parsed.data} vía ${res.provider}. Revisa Bandeja de entrada y Spam.`,
  };
}
