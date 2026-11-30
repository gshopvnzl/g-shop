import type { Prisma } from "@prisma/client";

/** Reserva el siguiente número de la secuencia (seguro con concurrencia) y arma el código. */
export async function nextClientCode(tx: Prisma.TransactionClient) {
  const settings = await tx.shopSettings.findUnique({ where: { id: 1 }, select: { clientCodePrefix: true } });
  const prefix = settings?.clientCodePrefix || "GS";
  const rows = await tx.$queryRaw<{ n: bigint }[]>`
    SELECT nextval(pg_get_serial_sequence('"ClientProfile"', 'clientNumber')) AS n`;
  const clientNumber = Number(rows[0].n);
  return { clientNumber, clientCode: `${prefix}-${clientNumber}` };
}

/**
 * "gs 1042", "GS-1042" o "1042" → "GS-1042".
 * Solo dígitos: hasta 6 cifras = código de cliente; 7+ = cédula (devuelve null).
 */
export function parseClientCode(raw: string, prefix = "GS") {
  const m = raw.trim().toUpperCase().match(/^(?:([A-Z]{2,4})[\s-]?)?(\d{3,7})$/);
  if (!m) return null;
  const [, p, digits] = m;
  if (p && p !== prefix.toUpperCase()) return null;
  if (!p && digits.length > 6) return null;
  return `${prefix.toUpperCase()}-${Number(digits)}`;
}

/**
 * Resuelve lo que escribe una persona a un código guardado:
 * "1042" → "GS-1042" (con el prefijo vigente); un código con otro prefijo se respeta tal cual.
 */
export function resolveClientCode(raw: string, prefix = "GS") {
  return parseClientCode(raw, prefix) ?? raw.trim().toUpperCase().replace(/\s+/g, "-");
}
