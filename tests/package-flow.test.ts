import { describe, expect, it } from "vitest";
import { PACKAGE_STATUSES, allowedNextStatuses, assertPackageTransition, packageTimestamps } from "@/lib/package-flow";

describe("flujo de estados de paquetes", () => {
  it("tiene los 5 estados que ve el cliente, en orden", () => {
    expect(PACKAGE_STATUSES).toEqual(["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP", "DELIVERED"]);
  });

  it("bodega solo avanza", () => {
    expect(allowedNextStatuses("WAREHOUSE", "PRE_ALERT")).toEqual(["RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP"]);
    expect(allowedNextStatuses("WAREHOUSE", "RECEIVED_AT_WAREHOUSE")).toEqual(["IN_TRANSIT", "READY_FOR_PICKUP"]);
    expect(allowedNextStatuses("WAREHOUSE", "DELIVERED")).toEqual([]);
    expect(() => assertPackageTransition("WAREHOUSE", "READY_FOR_PICKUP", "IN_TRANSIT")).toThrow();
    expect(() => assertPackageTransition("WAREHOUSE", "IN_TRANSIT", "PRE_ALERT")).toThrow();
  });

  it("admin puede corregir en cualquier sentido", () => {
    expect(() => assertPackageTransition("ADMIN", "DELIVERED", "READY_FOR_PICKUP")).not.toThrow();
    expect(allowedNextStatuses("ADMIN", "IN_TRANSIT")).toHaveLength(4);
  });

  it("rechaza el mismo estado", () => {
    expect(() => assertPackageTransition("ADMIN", "IN_TRANSIT", "IN_TRANSIT")).toThrow(/ya tiene/);
  });

  it("fija las fechas de recepción, de «listo» y de entrega", () => {
    expect(packageTimestamps("RECEIVED_AT_WAREHOUSE")).toHaveProperty("receivedAt");
    expect(packageTimestamps("READY_FOR_PICKUP")).toHaveProperty("readyForPickupAt");
    expect(packageTimestamps("DELIVERED")).toHaveProperty("deliveredDate");
    expect(packageTimestamps("IN_TRANSIT")).toEqual({});
  });
});
