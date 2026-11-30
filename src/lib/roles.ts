// Sin dependencias de runtime: se puede importar desde el middleware (Edge) y desde el cliente.
import type { Role } from "@prisma/client";

export type AppRole = Role;

/** Página de inicio de cada rol. */
export const ROLE_HOME: Record<Role, string> = {
  ADMIN: "/admin",
  WAREHOUSE: "/bodega",
  CLIENT: "/portal",
};

/** Prefijo de ruta → roles que pueden entrar. */
export const ROUTE_ACCESS: { prefix: string; roles: Role[] }[] = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/bodega", roles: ["WAREHOUSE", "ADMIN"] },
  { prefix: "/portal", roles: ["CLIENT"] },
];

// Constantes (misma referencia en cada llamada → `cache()` de React puede deduplicar).
export const ADMIN_ROLES: Role[] = ["ADMIN"];
export const WAREHOUSE_ROLES: Role[] = ["WAREHOUSE", "ADMIN"];
export const CLIENT_ROLES: Role[] = ["CLIENT"];
export const ALL_ROLES: Role[] = ["ADMIN", "WAREHOUSE", "CLIENT"];

export function canAccessPath(role: Role, path: string) {
  const rule = ROUTE_ACCESS.find((r) => path === r.prefix || path.startsWith(r.prefix + "/"));
  return !rule || rule.roles.includes(role);
}
