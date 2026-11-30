import type { Prisma } from "@prisma/client";
import type { OriginOption } from "@/lib/constants";

/** Regiones principales por defecto cuando no hay orígenes cargados. */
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

function normText(s?: string | null) {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

/** Limpia y valida un prefijo personalizado de país (ej. "gsc" → "GSC", "gs-co-" → "GS-CO"). */
export function sanitizeClientPrefix(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 12);
  return cleaned.length >= 1 ? cleaned : null;
}

/** Une un prefijo con el número correlativo del cliente sin duplicar guiones (ej. "GSC" + 1003 → "GSC-1003"). */
export function formatPrefixWithNumber(prefix: string, clientNumber: number): string {
  const clean = sanitizeClientPrefix(prefix) ?? "GS";
  return `${clean}-${clientNumber}`;
}

/** Convierte el país de ubicación del cliente en un código regional de 2 letras (VE, CO, US, CN…). */
export function regionCodeForCountry(country?: string | null): string | null {
  const normalized = normText(country);
  if (!normalized) return null;
  if (COUNTRY_TO_REGION[normalized]) return COUNTRY_TO_REGION[normalized];
  const letters = normalized.replace(/[^A-Z]/g, "");
  return letters.length >= 2 ? letters.slice(0, 2) : null;
}

const ORIGIN_SYNONYMS: Record<string, string[]> = {
  USA: ["USA", "US", "ESTADOS UNIDOS", "EE.UU.", "EEUU", "UNITED STATES", "MIAMI"],
  CHINA: ["CHINA", "CN", "GUANGZHOU", "SHENZHEN"],
  COLOMBIA: ["COLOMBIA", "CO", "COL", "BOGOTA", "CUCUTA", "MEDELLIN"],
};

/** Busca si un texto de país/almacén coincide con alguno de los orígenes configurados en Ajustes y devuelve su prefijo. */
export function findOriginPrefixForCountry(
  countryOrLabel?: string | null,
  origins?: Pick<OriginOption, "code" | "label" | "shortLabel" | "clientPrefix">[],
): string | null {
  const target = normText(countryOrLabel);
  if (!target || !origins?.length) return null;

  for (const o of origins) {
    const prefix = sanitizeClientPrefix(o.clientPrefix);
    if (!prefix) continue;
    const candidates = new Set<string>([
      normText(o.code),
      normText(o.label),
      normText(o.shortLabel),
      ...(ORIGIN_SYNONYMS[normText(o.code)] ?? []),
    ]);
    if (candidates.has(target)) return prefix;
    // También soporta etiquetas de almacén como "China (Guangzhou)" o "EE.UU. (Miami)"
    for (const c of candidates) {
      if (c.length >= 3 && target.includes(c)) return prefix;
    }
  }
  return null;
}

/**
 * Formatea el código visible del cliente según el país/origen del paquete (o almacén):
 * Si en Ajustes el origen tiene `clientPrefix` (ej. Colombia = "GSC" o "GS-CO") y conocemos `clientNumber`,
 * devuelve `GSC-1003` / `GS-CO-1003`; si no, conserva su `clientCode` actual.
 */
export function formatClientCodeForOrigin(
  clientCode: string,
  clientNumber: number | null | undefined,
  originCode: string | null | undefined,
  origins?: Pick<OriginOption, "code" | "clientPrefix">[],
): string {
  if (!clientNumber || !originCode || !origins?.length) return clientCode;
  const match = origins.find((o) => o.code.toUpperCase() === originCode.toUpperCase());
  const prefix = sanitizeClientPrefix(match?.clientPrefix);
  if (!prefix) return clientCode;
  return formatPrefixWithNumber(prefix, clientNumber);
}

/** Reserva el siguiente número de la secuencia (seguro con concurrencia) usando el prefijo configurado en Ajustes para ese país. */
export async function nextClientCode(tx: Prisma.TransactionClient, country?: string | null) {
  const settings = await tx.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } });
  const basePrefix = sanitizeClientPrefix(settings?.clientCodePrefix) ?? "GS";

  let origins: { code: string; label: string; shortLabel: string; clientPrefix: string | null }[] = [];
  try {
    origins = await tx.shippingOrigin.findMany({
      select: { code: true, label: true, shortLabel: true, clientPrefix: true },
    });
  } catch {
    origins = [];
  }

  const rows = await tx.$queryRaw<{ n: bigint }[]>`
    SELECT nextval(pg_get_serial_sequence('"ClientProfile"', 'clientNumber')) AS n`;
  const clientNumber = Number(rows[0].n);

  // 1) Si el país coincide con un origen en Ajustes que tiene su propio prefijo (ej. Colombia → GSC o GS-CO), úsalo
  const customPrefix = findOriginPrefixForCountry(country, origins);
  if (customPrefix) {
    return { clientNumber, clientCode: formatPrefixWithNumber(customPrefix, clientNumber) };
  }

  // 2) Venezuela usa el prefijo base configurado en Ajustes (ej. GS-1042 o GSV-1042); otros países caen a basePrefix-REGION
  const region = regionCodeForCountry(country);
  if (!region || region === "VE") {
    return { clientNumber, clientCode: formatPrefixWithNumber(basePrefix, clientNumber) };
  }
  return { clientNumber, clientCode: `${basePrefix}-${region}-${clientNumber}` };
}

/**
 * Acepta tanto códigos clásicos como códigos con prefijo por país:
 * - "gs 1042", "GS-1042", "1042" → "GS-1042"
 * - "GS-CO-1042", "gs co 1042", "GSC-1042", "COL-1042" → normalizado en mayúsculas con guiones.
 * Solo dígitos: hasta 6 cifras = código de cliente; 7+ = cédula (devuelve null).
 */
export function parseClientCode(raw: string, prefix = "GS") {
  const clean = raw.trim().toUpperCase();
  const pref = sanitizeClientPrefix(prefix) ?? "GS";

  if (/^[VEJPG][\s-]?\d{6,}$/.test(clean)) return null;

  // Formato compuesto: GS-CO-1042 o gs co 1042
  const regional = clean.match(/^([A-Z0-9]{1,8})[\s-]+([A-Z0-9]{1,6})[\s-]+(\d{3,7})$/);
  if (regional) {
    const [, p, reg, digits] = regional;
    if (`${p}-${reg}` !== pref && p !== pref) return null;
    return `${p}-${reg}-${Number(digits)}`;
  }

  // Formato clásico o solo dígitos: GS-1042, gs1042, 1042
  const m = clean.match(/^(?:([A-Z]{2,8})[\s-]?)?(\d{3,7})$/);
  if (!m) return null;
  const [, p, digits] = m;
  if (p && p !== pref) return null;
  if (!p && digits.length > 6) return null;
  return `${pref}-${Number(digits)}`;
}

/**
 * Extrae el número correlativo de cliente tanto si escriben solo dígitos ("1003")
 * como si escriben cualquier prefijo de país + número ("GS-1003", "GS-CO-1003", "GSC-1003", "USA 1003").
 * Descarta cédulas (V-12345678 / E-12345678 / 7+ dígitos).
 */
export function parseClientNumberOnly(raw: string): number | null {
  const clean = raw.trim().toUpperCase();
  if (/^\d{3,6}$/.test(clean)) {
    const n = Number(clean);
    return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
  }
  // Evita confundir cédulas tipo V-1234567 o J-12345678 (prefijo V/E/J/P/G + 7+ dígitos ya se descarta por {3,6})
  if (/^[VEJPG][\s-]?\d{6,}$/.test(clean)) return null;

  const prefixed = clean.match(/^[A-Z]{1,8}(?:[\s-]+[A-Z]{1,6})?[\s-]+(\d{3,6})$/) ?? clean.match(/^[A-Z]{2,8}(\d{3,6})$/);
  if (prefixed) {
    const n = Number(prefixed[1]);
    return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
  }
  return null;
}

/**
 * Resuelve lo que escribe una persona a un código normalizado:
 * "1042" → "GS-1042"; "gs co 1042" → "GS-CO-1042"; "gsc 1042" → "GSC-1042".
 */
export function resolveClientCode(raw: string, prefix = "GS") {
  return parseClientCode(raw, prefix) ?? raw.trim().toUpperCase().replace(/\s+/g, "-");
}

/**
 * Condición Prisma para buscar un cliente por cualquier variante de su código:
 * Si el cliente #1003 tiene guardado "GS-1003" pero en Ajustes Colombia es "GSC", buscar "GSC-1003", "GS-CO-1003" o "1003" lo encuentra al instante.
 */
export function clientProfileCodeMatch(raw: string, prefix = "GS"): Prisma.ClientProfileWhereInput {
  const numOnly = parseClientNumberOnly(raw);
  const resolved = resolveClientCode(raw, prefix);
  if (numOnly !== null) {
    return { OR: [{ clientNumber: numOnly }, { clientCode: resolved }] };
  }
  return { clientCode: resolved };
}
