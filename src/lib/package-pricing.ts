// Motor puro de cotización por peso (Decimal.js, sin Prisma ni Next).
// Soporta tarifas en $ (USD) y € (EUR, ej. Colombia) con conversión automática a $ (USD).
import Decimal from "decimal.js";
import type { OriginOption } from "@/lib/constants";

export type RateCurrency = "USD" | "EUR";

export const RATE_CURRENCIES: { code: RateCurrency; sign: string; label: string }[] = [
  { code: "USD", sign: "$", label: "$ Dólares (USD)" },
  { code: "EUR", sign: "€", label: "€ Euros (EUR)" },
];

export function currencySign(currency?: string | null): string {
  return currency?.toUpperCase() === "EUR" ? "€" : "$";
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

export function formatWithSign(amount: string | number, currency?: string | null): string {
  const num = typeof amount === "number" ? amount : Number(amount);
  const formatted = Number.isFinite(num)
    ? new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)
    : String(amount);
  return `${currencySign(currency)}${formatted}`;
}

export type PackageQuote = {
  weightKg: string;
  rateCurrency: RateCurrency;
  sign: string;
  /** Tarifa por kg en la moneda del país (€ o $) */
  ratePerKg: string;
  /** Tarifa equivalente por kg en dólares ($) */
  ratePerKgUsd: string;
  /** Tasa aplicada hacia USD (1 para USD; ej. 1.08 para EUR → USD) */
  exchangeToUsd: string;
  /** Subtotal en la moneda de origen (€ o $) */
  sourceTotal: string;
  /** Total final expresado en dólares ($) */
  totalUsd: string;
};

export function computePackageQuote(input: {
  weightKg: unknown;
  ratePerKg: unknown;
  rateCurrency?: string | null;
  exchangeToUsd?: unknown;
  originCode?: string | null;
}): PackageQuote | null {
  const weight = parsePosDecimal(input.weightKg);
  const rate = parsePosDecimal(input.ratePerKg);
  if (!weight || !rate) return null;

  const currency = normalizeRateCurrency(input.rateCurrency, input.originCode);
  const fx = currency === "USD" ? new Decimal(1) : (parsePosDecimal(input.exchangeToUsd) ?? new Decimal(1));

  const sourceTotal = r2(weight.times(rate));
  const ratePerKgUsd = currency === "USD" ? r2(rate) : r2(rate.times(fx));
  const totalUsd = currency === "USD" ? sourceTotal : r2(sourceTotal.times(fx));

  return {
    weightKg: weight.toFixed(2).replace(/\.?0+$/, (m) => (m === ".00" ? "" : m)),
    rateCurrency: currency,
    sign: currencySign(currency),
    ratePerKg: rate.toFixed(2),
    ratePerKgUsd: ratePerKgUsd.toFixed(2),
    exchangeToUsd: fx.toFixed(4).replace(/\.?0+$/, "") || "1",
    sourceTotal: sourceTotal.toFixed(2),
    totalUsd: totalUsd.toFixed(2),
  };
}

/**
 * Resuelve la cotización de un paquete usando primero la tarifa guardada en el paquete
 * y, si el paquete aún no tenía tarifa guardada, la tarifa configurada en Ajustes para su país de origen.
 */
export function resolvePackageQuote(
  pkg: {
    origin?: string | null;
    weightKg?: unknown;
    rateCurrency?: string | null;
    ratePerKg?: unknown;
    rateExchangeToUsd?: unknown;
  },
  origins?: Pick<OriginOption, "code" | "rateCurrency" | "ratePerKg" | "usdExchangeRate">[],
): PackageQuote | null {
  const originCfg = origins?.find((o) => o.code.toUpperCase() === (pkg.origin ?? "").toUpperCase());
  const ratePerKg = parsePosDecimal(pkg.ratePerKg) ? pkg.ratePerKg : originCfg?.ratePerKg;
  const rateCurrency = pkg.rateCurrency ?? originCfg?.rateCurrency ?? (pkg.origin?.toUpperCase() === "COLOMBIA" ? "EUR" : "USD");
  const exchangeToUsd = parsePosDecimal(pkg.rateExchangeToUsd) ? pkg.rateExchangeToUsd : originCfg?.usdExchangeRate;

  return computePackageQuote({
    weightKg: pkg.weightKg,
    ratePerKg,
    rateCurrency,
    exchangeToUsd,
    originCode: pkg.origin,
  });
}
