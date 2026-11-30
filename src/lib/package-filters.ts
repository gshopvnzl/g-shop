// Utilidades puras para los filtros del dashboard del cliente (se prueban con Vitest).

const toNumber = (s: string) => {
  const n = Number(s.trim().replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};

/** "10-50" → {min:10,max:50}; "10" → {min:10}; "-50" → {max:50}; inválido → null. */
export function parseWeightRange(raw?: string | null): { min?: number; max?: number } | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  const parts = s.split(/\s*-\s*/);
  if (parts.length === 1) {
    const n = toNumber(parts[0]);
    return Number.isNaN(n) ? null : { min: n };
  }
  if (parts.length === 2) {
    const a = parts[0] === "" ? undefined : toNumber(parts[0]);
    const b = parts[1] === "" ? undefined : toNumber(parts[1]);
    if ((a !== undefined && Number.isNaN(a)) || (b !== undefined && Number.isNaN(b))) return null;
    if (a === undefined && b === undefined) return null;
    if (a !== undefined && b !== undefined && a > b) return { min: b, max: a };
    return { min: a, max: b };
  }
  return null;
}

export function parsePositive(raw?: string | null): number | undefined {
  if (!raw?.trim()) return undefined;
  const n = toNumber(raw);
  return Number.isNaN(n) || n <= 0 ? undefined : n;
}
