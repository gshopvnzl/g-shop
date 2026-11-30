import { describe, expect, it } from "vitest";
import { passwordChangeSchema, profileSchema } from "@/lib/register-schema";
import { packageSchema } from "@/lib/package-schema";
import { resolveClientCode } from "@/lib/client-code";

const profile = { firstName: "María", lastName: "Pérez", email: "MARIA@Example.com", phone: "0412-111-2233", address: "Av. Principal, Torre Ejemplo", state: "Miranda", city: "Caracas" };

describe("perfil del cliente", () => {
  it("normaliza correo y teléfono", () => {
    const r = profileSchema.parse(profile);
    expect(r.email).toBe("maria@example.com");
    expect(r.phone).toBe("04121112233");
  });
  it("rechaza campos vacíos o erróneos", () => {
    expect(profileSchema.safeParse({ ...profile, firstName: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, email: "no-es-correo" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, phone: "123" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, address: "corta" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, city: "  " }).success).toBe(false);
  });
  it("valida el cambio de contraseña", () => {
    const ok = { currentPassword: "vieja1234", newPassword: "nueva1234", confirmPassword: "nueva1234" };
    expect(passwordChangeSchema.safeParse(ok).success).toBe(true);
    expect(passwordChangeSchema.safeParse({ ...ok, confirmPassword: "otra" }).success).toBe(false);
    expect(passwordChangeSchema.safeParse({ ...ok, newPassword: "vieja1234", confirmPassword: "vieja1234" }).success).toBe(false);
    expect(passwordChangeSchema.safeParse({ ...ok, newPassword: "corta", confirmPassword: "corta" }).success).toBe(false);
  });
});

describe("registro de paquete (bodega / admin por código de cliente)", () => {
  const base = { trackingCode: "tba123456", weightKg: "1.5", lengthCm: "30", widthCm: "20", heightCm: "10", shipmentType: "AIR" };

  it("acepta clientCode sin clientId y normaliza la guía", () => {
    const r = packageSchema.parse({ ...base, clientCode: "GS-1042" });
    expect(r.trackingCode).toBe("TBA123456");
    expect(r.initialStatus).toBe("RECEIVED_AT_WAREHOUSE");
  });
  it("exige identificar al cliente", () => {
    expect(packageSchema.safeParse(base).success).toBe(false);
    expect(packageSchema.safeParse({ ...base, clientId: "", clientCode: "" }).success).toBe(false);
  });
  it("permite registrar paquetes sin peso ni dimensiones en cualquier estado", () => {
    const noMeasures = { trackingCode: "TBA123456", shipmentType: "SEA", clientCode: "1042" };
    expect(packageSchema.safeParse(noMeasures).success).toBe(true);
    expect(packageSchema.safeParse({ ...noMeasures, initialStatus: "IN_TRANSIT" }).success).toBe(true);
    const pre = packageSchema.safeParse({ ...noMeasures, initialStatus: "PRE_ALERT", weightKg: "", lengthCm: "" });
    expect(pre.success).toBe(true);
    if (pre.success) expect(pre.data.weightKg).toBeUndefined();
  });
  it("rechaza valores no positivos o fuera de rango", () => {
    expect(packageSchema.safeParse({ ...base, clientCode: "1042", weightKg: "0" }).success).toBe(false);
    expect(packageSchema.safeParse({ ...base, clientCode: "1042", weightKg: "5000" }).success).toBe(false);
  });
});

describe("código de cliente", () => {
  it("resolveClientCode respeta códigos con otro prefijo", () => {
    expect(resolveClientCode("1042", "GS")).toBe("GS-1042");
    expect(resolveClientCode("gs 1042", "GS")).toBe("GS-1042");
    expect(resolveClientCode("CLI-1042", "GS")).toBe("CLI-1042");
  });
});
