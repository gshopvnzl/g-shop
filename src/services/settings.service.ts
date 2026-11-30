import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

const getCachedSettings = cache(async () => {
  const found = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  if (found) return found;
  return prisma.shopSettings.create({ data: { id: 1, businessName: "Mi Personal Shopper" } });
});

/** Devuelve la configuración singleton (memoizada por request cuando no se pasa una transacción). */
export async function getSettings(db?: Db) {
  if (!db || db === prisma) return getCachedSettings();
  const found = await db.shopSettings.findUnique({ where: { id: 1 } });
  if (found) return found;
  return db.shopSettings.create({ data: { id: 1, businessName: "Mi Personal Shopper" } });
}
