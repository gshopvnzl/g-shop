/** "v-12.345.678" → "V12345678". Solo dígitos → se asume venezolano ("V"). */
export function normalizeNationalId(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^\d/.test(s) ? `V${s}` : s;
}

export const isValidNationalId = (id: string) => /^[VEJGP]\d{5,9}$/.test(id);

/** Para buscar "12345678" sin saber si es V o E. */
export function nationalIdCandidates(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^\d+$/.test(s) ? [`V${s}`, `E${s}`] : [s];
}
