import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { DEFAULT_ORIGINS, type OriginOption } from "@/lib/constants";
import { defaultUnitForOrigin } from "@/lib/package-pricing";

export type SerializedOrigin = OriginOption & {
  id: string;
  isActive: boolean;
  sortOrder: number;
};

/**
 * Devuelve todos los orígenes configurados en BD (si aún no hay ninguno, siembra los 4 base).
 * Si alguna columna nueva todavía no existe (antes de correr db:upgrade14), cae limpiamente a DEFAULT_ORIGINS.
 */
export const getAllOrigins = cache(async (): Promise<SerializedOrigin[]> => {
  try {
    let rows = await prisma.shippingOrigin.findMany({ orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
    if (rows.length === 0) {
      await prisma.shippingOrigin.createMany({
        data: DEFAULT_ORIGINS.map((o, i) => ({
          code: o.code,
          label: o.label,
          shortLabel: o.shortLabel,
          receivedText: o.receivedText,
          clientPrefix: o.clientPrefix ?? null,
          rateUnit: o.rateUnit ?? defaultUnitForOrigin(o.code),
          rateCurrency: o.rateCurrency ?? (o.code === "COLOMBIA" ? "EUR" : "USD"),
          ratePerKg: o.ratePerKg ?? null,
          usdExchangeRate: o.usdExchangeRate ?? (o.code === "COLOMBIA" ? "1.08" : "1"),
          color: o.color,
          sortOrder: i,
          isActive: true,
        })),
        skipDuplicates: true,
      });
      rows = await prisma.shippingOrigin.findMany({ orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
    }
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      label: r.label,
      shortLabel: r.shortLabel,
      receivedText: r.receivedText,
      clientPrefix: r.clientPrefix ?? null,
      rateUnit: r.rateUnit || defaultUnitForOrigin(r.code),
      rateCurrency: r.rateCurrency || (r.code === "COLOMBIA" ? "EUR" : "USD"),
      ratePerKg: r.ratePerKg ? r.ratePerKg.toString() : null,
      usdExchangeRate: r.usdExchangeRate ? r.usdExchangeRate.toString() : r.code === "COLOMBIA" ? "1.08" : "1",
      color: r.color,
      isActive: r.isActive,
      sortOrder: r.sortOrder,
    }));
  } catch {
    return DEFAULT_ORIGINS.map((o, i) => ({
      id: `default_${o.code.toLowerCase()}`,
      code: o.code,
      label: o.label,
      shortLabel: o.shortLabel,
      receivedText: o.receivedText,
      clientPrefix: o.clientPrefix ?? null,
      rateUnit: o.rateUnit ?? defaultUnitForOrigin(o.code),
      rateCurrency: o.rateCurrency ?? (o.code === "COLOMBIA" ? "EUR" : "USD"),
      ratePerKg: o.ratePerKg ?? null,
      usdExchangeRate: o.usdExchangeRate ?? (o.code === "COLOMBIA" ? "1.08" : "1"),
      color: o.color,
      isActive: true,
      sortOrder: i,
    }));
  }
});

/** Orígenes activos listos para selects, filtros, tarifas y badges (memoizado por request). */
export const getActiveOrigins = cache(async (): Promise<OriginOption[]> => {
  const all = await getAllOrigins();
  const active = all.filter((o) => o.isActive);
  return (active.length > 0 ? active : DEFAULT_ORIGINS).map((o) => ({
    code: o.code,
    label: o.label,
    shortLabel: o.shortLabel,
    receivedText: o.receivedText,
    clientPrefix: o.clientPrefix ?? null,
    rateUnit: o.rateUnit ?? defaultUnitForOrigin(o.code),
    rateCurrency: o.rateCurrency ?? "USD",
    ratePerKg: o.ratePerKg ?? null,
    usdExchangeRate: o.usdExchangeRate ?? "1",
    color: o.color,
  }));
});
