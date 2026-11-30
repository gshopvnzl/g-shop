import type { Prisma } from "@prisma/client";

/** Regiones principales con su código corto para el Código de Cliente (ej. GS-CO-1042). */
export const CLIENT_REGION_COUNTRIES = [
  { country: "Venezuela", code: "VE" },
  { country: "Colombia", code: "CO" },
  { country: "Estados Unidos", code: "US" },
  { country: "China", code: "CN" },
] as const;

const COUNTRY_TO_REGION: Record<string, string> = {
  VENEZUELA: "VE",
  VE: "VE",
  VZLA: "VE",
  COLOMBIA: "CO",
  CO: "CO",
  COL: "CO",
  "ESTADOS UNIDOS": "US",
  USA: "US",
  US: "US",
  "EE.UU.": "US",
  EEUU: "US",
  "UNITED STATES": "US",
  CHINA: "CN",
  CN: "CN",
  PANAMA: "PA",
  ESPANA: "ES",
  SPAIN: "ES",
  MEXICO: "MX",
  CHILE: "CL",
  PERU: "PE",
  ECUADOR: "EC",
  ARGENTINA: "AR",
  "REPUBLICA DOMINICANA": "DO",
};

/** Convierte el país de ubicación del cliente en un código regional de 2 letras (VE, CO, US, CN…). */
export function regionCodeForCountry(country?: string | null): string | null {
  if (!country) return null;
  const normalized = country
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
  if (!normalized) return null;
  if (COUNTRY_TO_REGION[normalized]) return COUNTRY_TO_REGION[normalized];
  const letters = normalized.replace(/[^A-Z]/g, "");
  return letters.length >= 2 ? letters.slice(0, 2) : null;
}

/** Reserva el siguiente número de la secuencia (seguro con concurrencia) y arma el código por región. */
export async function nextClientCode(tx: Prisma.TransactionClient, country?: string | null) {
  const settings = await tx.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } });
  const prefix = settings?.clientCodePrefix || "GS";
  const region = regionCodeForCountry(country);
  const rows = await tx.$queryRaw<{ n: bigint }[]>`
    SELECT nextval(pg_get_serial_sequence('"ClientProfile"', 'clientNumber')) AS n`;
  const clientNumber = Number(rows[0].n);
  const clientCode = region ? `${prefix}-${region}-${clientNumber}` : `${prefix}-${clientNumber}`;
  return { clientNumber, clientCode };
}

/**
 * Acepta tanto códigos clásicos como regionales:
 * - "gs 1042", "GS-1042", "1042" → "GS-1042"
 * - "GS-CO-1042", "gs co 1042", "GS-VE-1042", "GS-US-1042", "GS-CN-1042" → "GS-CO-1042"…
 * Solo dígitos: hasta 6 cifras = código de cliente; 7+ = cédula (devuelve null).
 */
export function parseClientCode(raw: string, prefix = "GS") {
  const clean = raw.trim().toUpperCase();
  const pref = prefix.toUpperCase();

  // Formato regional: GS-CO-1042 o gs co 1042
  const regional = clean.match(/^([A-Z]{2,5})[\s-]+([A-Z]{2})[\s-]+(\d{3,7})$/);
  if (regional) {
    const [, p, reg, digits] = regional;
    if (p !== pref) return null;
    return `${pref}-${reg}-${Number(digits)}`;
  }

  // Formato clásico o solo dígitos: GS-1042, gs1042, 1042
  const m = clean.match(/^(?:([A-Z]{2,5})[\s-]?)?(\d{3,7})$/);
  if (!m) return null;
  const [, p, digits] = m;
  if (p && p !== pref) return null;
  if (!p && digits.length > 6) return null;
  return `${pref}-${Number(digits)}`;
}

/** Extrae el número de cliente cuando alguien escribe solo dígitos (ej. "1042") para encontrar GS-1042 y GS-CO-1042. */
export function parseClientNumberOnly(raw: string): number | null {
  const clean = raw.trim();
  if (!/^\d{3,6}$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

/**
 * Resuelve lo que escribe una persona a un código guardado:
 * "1042" → "GS-1042"; "gs co 1042" → "GS-CO-1042"; códigos con otro prefijo se respetan tal cual.
 */
export function resolveClientCode(raw: string, prefix = "GS") {
  return parseClientCode(raw, prefix) ?? raw.trim().toUpperCase().replace(/\s+/g, "-");
}

/** Condición Prisma para buscar un cliente por código completo (GS-CO-1042) o solo número (1042). */
export function clientProfileCodeMatch(raw: string, prefix = "GS"): Prisma.ClientProfileWhereInput {
  const numOnly = parseClientNumberOnly(raw);
  const resolved = resolveClientCode(raw, prefix);
  if (numOnly !== null) {
    return { OR: [{ clientNumber: numOnly }, { clientCode: resolved }] };
  }
  return { clientCode: resolved };
}
