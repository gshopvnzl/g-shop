import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { DEFAULT_ORIGINS, type OriginOption } from "@/lib/constants";

/**
 * Devuelve todos los orígenes configurados en BD (si aún no hay ninguno, siembra los 4 base).
 * Si la tabla o alguna columna nueva todavía no existe (antes de correr db:upgrade13), cae limpiamente a DEFAULT_ORIGINS.
 */
export const getAllOrigins = cache(async () => {
  try {
    const rows = await prisma.shippingOrigin.findMany({ orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
    if (rows.length > 0) return rows;
    await prisma.shippingOrigin.createMany({
      data: DEFAULT_ORIGINS.map((o, i) => ({
        code: o.code,
        label: o.label,
        shortLabel: o.shortLabel,
        receivedText: o.receivedText,
        clientPrefix: o.clientPrefix ?? null,
        color: o.color,
        sortOrder: i,
        isActive: true,
      })),
      skipDuplicates: true,
    });
    return prisma.shippingOrigin.findMany({ orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
  } catch {
    return DEFAULT_ORIGINS.map((o, i) => ({
      id: `default_${o.code.toLowerCase()}`,
      code: o.code,
      label: o.label,
      shortLabel: o.shortLabel,
      receivedText: o.receivedText,
      clientPrefix: o.clientPrefix ?? null,
      color: o.color,
      isActive: true,
      sortOrder: i,
      createdAt: new Date(0),
    }));
  }
});

/** Orígenes activos listos para selects, filtros y badges (memoizado por request). */
export const getActiveOrigins = cache(async (): Promise<OriginOption[]> => {
  const all = await getAllOrigins();
  const active = all.filter((o) => o.isActive);
  return (active.length > 0 ? active : DEFAULT_ORIGINS).map((o) => ({
    code: o.code,
    label: o.label,
    shortLabel: o.shortLabel,
    receivedText: o.receivedText,
    clientPrefix: o.clientPrefix ?? null,
    color: o.color,
  }));
});
