// Etiquetas de estado de paquete según su ORIGEN. Módulo puro: lo usan servidor, cliente y tests.
import type { PackageStatus } from "@prisma/client";
import { getOriginShort, type OriginOption, type PackageOrigin } from "@/lib/constants";

/** Texto del paso 2 (recibido en el almacén de origen) para los orígenes base. */
const RECEIVED_BY_ORIGIN: Record<string, string> = {
  USA: "En bodega / Aduana USA",
  CHINA: "En aduana / China",
  COLOMBIA: "En bodega / Colombia",
  OTHER: "En bodega / Aduana origen",
};

const COMMON: Record<Exclude<PackageStatus, "RECEIVED_AT_WAREHOUSE">, string> = {
  PRE_ALERT: "Por recibir",
  IN_TRANSIT: "En tránsito",
  READY_FOR_PICKUP: "En Venezuela / Destino",
  DELIVERED: "Entregado",
};

/** Etiqueta exacta del estado de UN paquete, según su origen (soporta orígenes dinámicos). */
export function getPackageStatusLabel(status: PackageStatus, origin: PackageOrigin = "CHINA", origins?: OriginOption[]) {
  if (status !== "RECEIVED_AT_WAREHOUSE") return COMMON[status];
  const custom = origins?.find((o) => o.code === origin);
  if (custom) return custom.receivedText;
  return RECEIVED_BY_ORIGIN[origin] ?? `En bodega / ${getOriginShort(origin)}`;
}

/** Los 5 textos del recorrido de un origen, en orden. */
export function getPackageStatusSteps(origin: PackageOrigin = "CHINA", origins?: OriginOption[]) {
  return (["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP", "DELIVERED"] as const).map((s) =>
    getPackageStatusLabel(s, origin, origins),
  );
}

type DimVal = { toString(): string } | string | number | null | undefined;

/** Formatea dimensiones (L × An × Al). Si es pre-alerta con medidas parciales, muestra las disponibles. */
export function formatPackageDims(lengthCm: DimVal, widthCm: DimVal, heightCm: DimVal): string | null {
  const l = lengthCm !== null && lengthCm !== undefined && String(lengthCm) !== "" ? String(lengthCm) : null;
  const w = widthCm !== null && widthCm !== undefined && String(widthCm) !== "" ? String(widthCm) : null;
  const h = heightCm !== null && heightCm !== undefined && String(heightCm) !== "" ? String(heightCm) : null;
  if (l && w && h) return `${l} × ${w} × ${h}`;
  const parts = [l ? `L ${l}` : null, w ? `An ${w}` : null, h ? `Al ${h}` : null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Últimos 4 caracteres del tracking para identificar rápidamente el paquete junto a su foto. */
export function lastFourTracking(code: string): string {
  const s = code.trim().toUpperCase();
  return s.length > 4 ? s.slice(-4) : s;
}
