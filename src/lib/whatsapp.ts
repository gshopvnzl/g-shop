import { onlyDigits } from "@/lib/utils";

/**
 * Normaliza un teléfono al formato internacional que exige WhatsApp (sin +, sin 0 inicial).
 * - Venezuela local: "0424-2010106" / "04121234567" / "4242010106" / "5804242010106" → "584242010106"
 * - Colombia local móvil (10 dígitos empezando en 3): "3001234567" → "573001234567"
 * - Números que ya traen código de país (58…, 57…, 1…, 86…, 34…) se conservan tal cual.
 */
export function normalizeWhatsappPhone(phone: string): string {
  let digits = onlyDigits(phone);
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);

  // Venezuela con 58 + 0 sobrante: 5804141234567 -> 584141234567
  if (/^580(4\d{9})$/.test(digits)) {
    return `58${digits.slice(3)}`;
  }
  // Venezuela local con 0 inicial (0412, 0414, 0416, 0424, 0426)
  if (/^0(4\d{9})$/.test(digits)) {
    return `58${digits.slice(1)}`;
  }
  // Venezuela móvil sin 0 inicial ni código de país (10 dígitos)
  if (/^(4(?:12|14|16|24|26)\d{7})$/.test(digits)) {
    return `58${digits}`;
  }
  // Colombia móvil local (10 dígitos empezando por 3)
  if (/^(3\d{9})$/.test(digits)) {
    return `57${digits}`;
  }
  return digits;
}

export const renderTemplate = (body: string, vars: Record<string, string>) =>
  body.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);

export const buildWaLink = (phone: string, text: string) => {
  const normalized = normalizeWhatsappPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
};
