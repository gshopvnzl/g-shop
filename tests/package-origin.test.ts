import { describe, expect, it } from "vitest";
import { packageEditSchema, packageSchema } from "@/lib/package-schema";

const base = { trackingCode: "tba123456", weightKg: "1.5", lengthCm: "30", widthCm: "20", heightCm: "10", shipmentType: "AIR", clientCode: "GS-1042" };

describe("origen y orden vinculada al registrar un paquete", () => {
  it("el origen y la orden son opcionales (paquete independiente por defecto)", () => {
    const r = packageSchema.parse(base);
    expect(r.origin).toBeUndefined(); // la acción usará el origen por defecto de Ajustes
    expect(r.orderId).toBeUndefined();
  });
  it("acepta USA / CHINA / COLOMBIA / OTHER y orígenes dinámicos válidos, y rechaza códigos inválidos", () => {
    for (const o of ["USA", "CHINA", "COLOMBIA", "PANAMA", "OTHER"]) expect(packageSchema.parse({ ...base, origin: o }).origin).toBe(o);
    expect(packageSchema.safeParse({ ...base, origin: "X" }).success).toBe(false);
    expect(packageSchema.safeParse({ ...base, origin: "bad code!" }).success).toBe(false);
  });
  it("«Sin orden» (cadena vacía) se trata como paquete independiente", () => {
    expect(packageSchema.parse({ ...base, orderId: "" }).orderId).toBeUndefined();
    expect(packageSchema.parse({ ...base, orderId: "ckx123" }).orderId).toBe("ckx123");
  });
});

describe("edición de un paquete", () => {
  const edit = { trackingCode: "tba123456", origin: "USA", shipmentType: "SEA" };
  it("exige origen y tipo de envío; peso y medidas se validan en la acción según el estado", () => {
    expect(packageEditSchema.safeParse(edit).success).toBe(true);
    expect(packageEditSchema.safeParse({ ...edit, origin: undefined }).success).toBe(false);
    expect(packageEditSchema.safeParse({ ...edit, weightKg: "0" }).success).toBe(false);
    expect(packageEditSchema.parse({ ...edit, orderId: "" }).orderId).toBeUndefined();
  });
});
