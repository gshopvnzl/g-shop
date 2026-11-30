// Moneda de referencia de una orden (p. ej. USD → Bs.). Módulo puro.
// Solo existe una referencia REAL si hay otra moneda distinta de la base y una tasa válida (> 0 y distinta de 1).
import Decimal from "decimal.js";

export type Reference<C extends string = string> = { localCurrency: C | null; exchangeRate: string | null };

export function normalizeReference<C extends string = string>(base: string, local?: C | null, rate?: unknown): Reference<C> {
  if (!local || local === base) return { localCurrency: null, exchangeRate: null };
  let r: Decimal;
  try {
    r = new Decimal(String(rate ?? "").trim().replace(",", "."));
  } catch {
    return { localCurrency: null, exchangeRate: null };
  }
  if (!r.isFinite() || r.lte(0) || r.eq(1)) return { localCurrency: null, exchangeRate: null };
  return { localCurrency: local, exchangeRate: r.toFixed(6) };
}

/** Importe en la moneda de referencia, o null si no hay una referencia válida (nunca multiplica por defecto). */
export function referenceAmount(total: unknown, base: string, local?: string | null, rate?: unknown): { amount: string; currency: string } | null {
  const ref = normalizeReference(base, local, rate);
  if (!ref.localCurrency || !ref.exchangeRate) return null;
  try {
    return { amount: new Decimal(String(total)).times(ref.exchangeRate).toFixed(2), currency: ref.localCurrency };
  } catch {
    return null;
  }
}
