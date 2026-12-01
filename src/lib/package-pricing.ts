// Motor puro de cotización general por bodega (Decimal.js, sin Prisma ni Next).
// Unidades soportadas por bodega:
// - KG   → Por Kilo (ej. Bodega Colombia en € con conversión a $)
// - CBM  → Por Metro Cúbico m³ (ej. Bodega China en $)
// - CUFT → Por Pie Cúbico ft³ (ej. Bodega Estados Unidos en $)
import Decimal from "decimal.js";
import type { OriginOption } from "@/lib/constants";

export type RateCurrency = "USD" | "EUR";
export type RateUnit = "KG" | "CBM" | "CUFT";

export const RATE_CURRENCIES: { code: RateCurrency; sign: string; label: string }[] = [
  { code: "USD", sign: "$", label: "$ Dólares (USD)" },
  { code: "EUR", sign: "€", label: "€ Euros (EUR)" },
];

export const RATE_UNITS: { code: RateUnit; short: string; label: string }[] = [
  { code: "KG", short: "kg", label: "Por Kilo (kg)" },
  { code: "CBM", short: "CBM", label: "Por Metro Cúbico (CBM)" },
  { code: "CUFT", short: "ft³", label: "Por Pie Cúbico (ft³)" },
];

// 1 pie cúbico = (30.48 cm)^3 = 28316.846592 cm³
const CM3_PER_CUFT = new Decimal("28316.846592");
const CM3_PER_CBM = new Decimal("1000000");

export function currencySign(currency?: string | null): string {
  return currency?.toUpperCase() === "EUR" ? "€" : "$";
}

export function unitShortLabel(unit?: string | null): string {
  const u = unit?.toUpperCase();
  if (u === "CBM") return "CBM";
  if (u === "CUFT") return "ft³";
  return "kg";
}

export function defaultUnitForOrigin(originCode?: string | null): RateUnit {
  const c = originCode?.toUpperCase();
  if (c === "CHINA") return "CBM";
  if (c === "USA") return "CUFT";
  return "KG";
}

export function normalizeRateUnit(unit?: string | null, originCode?: string | null): RateUnit {
  const u = unit?.toUpperCase();
  if (u === "KG" || u === "CBM" || u === "CUFT") return u;
  return defaultUnitForOrigin(originCode);
}

export function normalizeRateCurrency(currency?: string | null, originCode?: string | null): RateCurrency {
  if (currency?.toUpperCase() === "EUR") return "EUR";
  if (currency?.toUpperCase() === "USD") return "USD";
  return originCode?.toUpperCase() === "COLOMBIA" ? "EUR" : "USD";
}

function parsePosDecimal(val: unknown): Decimal | null {
  if (val === null || val === undefined) return null;
  const raw = String(val).trim().replace(",", ".");
  if (!raw) return null;
  try {
    const d = new Decimal(raw);
    return d.isFinite() && d.gt(0) ? d : null;
  } catch {
    return null;
  }
}

const r2 = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/** Calcula el volumen (en CBM o ft³) a partir de largo × ancho × alto en centímetros. */
export function computeVolumeFromCm(
  lengthCm: unknown,
  widthCm: unknown,
  heightCm: unknown,
  unit: "CBM" | "CUFT",
): Decimal | null {
  const l = parsePosDecimal(lengthCm);
  const w = parsePosDecimal(widthCm);
  const h = parsePosDecimal(heightCm);
  if (!l || !w || !h) return null;
  const cm3 = l.times(w).times(h);
  return unit === "CBM" ? cm3.div(CM3_PER_CBM) : cm3.div(CM3_PER_CUFT);
}

export type PackageQuote = {
  rateUnit: RateUnit;
  unitLabel: string; // "kg" | "CBM" | "ft³"
  quantity: string;  // cantidad cobrable formateada (ej. "0.96", "0.1250", "2.45")
  rateCurrency: RateCurrency;
  sign: string;      // "$" | "€"
  /** Tarifa general por unidad en la moneda del país (€ o $) */
  ratePerUnit: string;
  /** Tarifa equivalente por unidad en dólares ($) */
  ratePerUnitUsd: string;
  /** Compatibilidad con vistas que leen weightKg / ratePerKg / ratePerKgUsd */
  weightKg: string;
  ratePerKg: string;
  ratePerKgUsd: string;
  exchangeToUsd: string;
  /** Subtotal en la moneda propia del origen (€ para Colombia, $ para los demás) */
  sourceTotal: string;
  /** Monto formateado con su signo propio (ej. "€167.64" o "$153.36") */
  formattedTotal: string;
  /** Mismo valor numérico del total (sin conversión) */
  totalUsd: string;
  /** Indica si se aplicó una tarifa preferencial manual distinta a la oficial */
  isPreferential?: boolean;
};

/** Formatea totales separados por moneda SIN convertir (ej. "€167.64", "$153.36", o "$153.36 + €167.64"). */
export function formatMultiCurrencyTotal(usd: number | string | Decimal, eur: number | string | Decimal): string {
  const u = new Decimal(usd || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const e = new Decimal(eur || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const hasU = u.gt(0);
  const hasE = e.gt(0);
  if (hasU && hasE) return `$${u.toFixed(2)} + €${e.toFixed(2)}`;
  if (hasE) return `€${e.toFixed(2)}`;
  return `$${u.toFixed(2)}`;
}

export function computePackageQuote(input: {
  rateUnit?: string | null;
  weightKg?: unknown;
  volumeAmount?: unknown;
  lengthCm?: unknown;
  widthCm?: unknown;
  heightCm?: unknown;
  ratePerKg?: unknown; // tarifa por unidad (kg, CBM o ft³)
  rateCurrency?: string | null;
  exchangeToUsd?: unknown;
  originCode?: string | null;
  isPreferential?: boolean;
}): PackageQuote | null {
  const rate = parsePosDecimal(input.ratePerKg);
  if (!rate) return null;

  const unit = normalizeRateUnit(input.rateUnit, input.originCode);
  let qty: Decimal | null = null;
  if (unit === "KG") {
    qty = parsePosDecimal(input.weightKg);
  } else {
    qty =
      parsePosDecimal(input.volumeAmount) ??
      computeVolumeFromCm(input.lengthCm, input.widthCm, input.heightCm, unit);
  }
  if (!qty) return null;

  const currency = normalizeRateCurrency(input.rateCurrency, input.originCode);
  const sign = currencySign(currency);
  const sourceTotal = r2(qty.times(rate));

  const formattedQty =
    unit === "CBM"
      ? qty.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toString()
      : qty.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString();

  const rateStr = rate.toFixed(2);
  const totalStr = sourceTotal.toFixed(2);

  return {
    rateUnit: unit,
    unitLabel: unitShortLabel(unit),
    quantity: formattedQty,
    rateCurrency: currency,
    sign,
    ratePerUnit: rateStr,
    ratePerUnitUsd: rateStr,
    weightKg: formattedQty,
    ratePerKg: rateStr,
    ratePerKgUsd: rateStr,
    exchangeToUsd: "1",
    sourceTotal: totalStr,
    formattedTotal: `${sign}${totalStr}`,
    totalUsd: totalStr,
    isPreferential: Boolean(input.isPreferential),
  };
}

/** Normaliza el mapa JSON de tarifas preferenciales por bodega del cliente (ej. { COLOMBIA: "12.50" }). */
export function parsePreferentialRates(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const code = k.trim().toUpperCase();
    if (!/^[A-Z0-9_]{2,24}$/.test(code)) continue;
    const dec = parsePosDecimal(v);
    if (dec) out[code] = dec.toFixed(2);
  }
  return out;
}

export function getClientPreferentialRate(
  rates: Record<string, string> | unknown | null | undefined,
  originCode?: string | null,
): string | null {
  if (!originCode) return null;
  const map = parsePreferentialRates(rates);
  return map[originCode.trim().toUpperCase()] ?? null;
}

/**
 * Resuelve la cotización de un paquete con prioridad:
 * 1. Tarifa preferencial manual del paquete (`pkg.ratePerKg`)
 * 2. Tarifa preferencial permanente del cliente para esa bodega (`clientPreferentialRates[origin]`)
 * 3. Tarifa general vigente configurada en Ajustes para esa bodega (`originCfg.ratePerKg`)
 */
export function resolvePackageQuote(
  pkg: {
    origin?: string | null;
    weightKg?: unknown;
    volumeAmount?: unknown;
    lengthCm?: unknown;
    widthCm?: unknown;
    heightCm?: unknown;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: unknown;
    rateExchangeToUsd?: unknown;
  },
  origins?: Pick<OriginOption, "code" | "rateUnit" | "rateCurrency" | "ratePerKg" | "usdExchangeRate">[],
  clientPreferentialRates?: Record<string, string> | unknown | null,
): PackageQuote | null {
  const originCfg = origins?.find((o) => o.code.toUpperCase() === (pkg.origin ?? "").toUpperCase());
  const customPkgRate = parsePosDecimal(pkg.ratePerKg);
  const clientPrefStr = getClientPreferentialRate(clientPreferentialRates, pkg.origin);
  const clientPrefRate = parsePosDecimal(clientPrefStr);
  const officialRate = parsePosDecimal(originCfg?.ratePerKg);

  const rateUnit = originCfg?.rateUnit ?? pkg.rateUnit ?? defaultUnitForOrigin(pkg.origin);
  const rateCurrency =
    originCfg?.rateCurrency ?? pkg.rateCurrency ?? (pkg.origin?.toUpperCase() === "COLOMBIA" ? "EUR" : "USD");
  const exchangeToUsd = parsePosDecimal(originCfg?.usdExchangeRate)
    ? originCfg?.usdExchangeRate
    : pkg.rateExchangeToUsd;

  const chosenCustom = customPkgRate ?? clientPrefRate;
  const isPreferential = Boolean(chosenCustom && (!officialRate || !chosenCustom.eq(officialRate)));
  const effectiveRate = customPkgRate ? pkg.ratePerKg : clientPrefRate ? clientPrefStr : originCfg?.ratePerKg;

  return computePackageQuote({
    rateUnit,
    weightKg: pkg.weightKg,
    volumeAmount: pkg.volumeAmount,
    lengthCm: pkg.lengthCm,
    widthCm: pkg.widthCm,
    heightCm: pkg.heightCm,
    ratePerKg: effectiveRate,
    rateCurrency,
    exchangeToUsd,
    originCode: pkg.origin,
    isPreferential,
  });
}
