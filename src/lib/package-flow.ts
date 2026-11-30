// Reglas puras de estados de paquetes (sin Prisma): las usan el servidor y la tabla del cliente.
import type { PackageStatus, Role } from "@prisma/client";
import { AppError } from "@/lib/errors";

export const PACKAGE_STATUSES: PackageStatus[] = ["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP", "DELIVERED"];

// Bodega solo avanza el flujo; el ADMIN puede corregir en cualquier sentido.
const FORWARD: Record<PackageStatus, PackageStatus[]> = {
  PRE_ALERT: ["RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP"],
  RECEIVED_AT_WAREHOUSE: ["IN_TRANSIT", "READY_FOR_PICKUP"],
  IN_TRANSIT: ["READY_FOR_PICKUP"],
  READY_FOR_PICKUP: ["DELIVERED"],
  DELIVERED: [],
};

export function allowedNextStatuses(role: Role, from: PackageStatus): PackageStatus[] {
  if (role === "ADMIN") return PACKAGE_STATUSES.filter((s) => s !== from);
  return FORWARD[from];
}

export function assertPackageTransition(role: Role, from: PackageStatus, to: PackageStatus) {
  if (from === to) throw new AppError("NOOP", "El paquete ya tiene ese estado.");
  if (!allowedNextStatuses(role, from).includes(to)) {
    throw new AppError("INVALID_TRANSITION", "Ese cambio de estado no está permitido para tu rol.");
  }
}

export function packageTimestamps(to: PackageStatus, now = new Date()) {
  if (to === "RECEIVED_AT_WAREHOUSE") return { receivedAt: now };
  if (to === "READY_FOR_PICKUP") return { readyForPickupAt: now };
  if (to === "DELIVERED") return { deliveredDate: now };
  return {};
}
