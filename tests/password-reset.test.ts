import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/register-schema";
import { generateToken, hashToken } from "@/lib/tokens";

describe("recuperación de contraseña: esquemas y tokens", () => {
  it("normaliza correos válidos y rechaza correos inválidos en forgotPasswordSchema", () => {
    const ok = forgotPasswordSchema.safeParse({ email: "  Cliente@Ejemplo.COM  " });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.email).toBe("cliente@ejemplo.com");

    expect(forgotPasswordSchema.safeParse({ email: "" }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: "no-es-correo" }).success).toBe(false);
  });

  it("valida token, longitud de contraseña y coincidencia en resetPasswordSchema", () => {
    const token = generateToken();

    expect(
      resetPasswordSchema.safeParse({
        token,
        newPassword: "NuevaClave123",
        confirmPassword: "NuevaClave123",
      }).success,
    ).toBe(true);

    // Token vacío o demasiado corto
    expect(
      resetPasswordSchema.safeParse({
        token: "corto",
        newPassword: "NuevaClave123",
        confirmPassword: "NuevaClave123",
      }).success,
    ).toBe(false);

    // Contraseña menor a 8 caracteres
    expect(
      resetPasswordSchema.safeParse({
        token,
        newPassword: "1234567",
        confirmPassword: "1234567",
      }).success,
    ).toBe(false);

    // Contraseñas distintas
    expect(
      resetPasswordSchema.safeParse({
        token,
        newPassword: "NuevaClave123",
        confirmPassword: "OtraClave456",
      }).success,
    ).toBe(false);
  });

  it("genera tokens únicos y los hashea en SHA-256 hex sin exponer el valor en claro", () => {
    const t1 = generateToken();
    const t2 = generateToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const h1 = hashToken(t1);
    expect(h1).toBe(hashToken(t1));
    expect(h1).not.toBe(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });
});
