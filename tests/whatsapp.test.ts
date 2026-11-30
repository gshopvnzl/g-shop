import { describe, expect, it } from "vitest";
import { buildWaLink, normalizeWhatsappPhone } from "@/lib/whatsapp";

describe("normalización de números de WhatsApp", () => {
  it("agrega +58 automáticamente a celulares venezolanos locales (0412, 0414, 0416, 0424, 0426)", () => {
    expect(normalizeWhatsappPhone("04242010106")).toBe("584242010106");
    expect(normalizeWhatsappPhone("0414-825-3980")).toBe("584148253980");
    expect(normalizeWhatsappPhone("4121856450")).toBe("584121856450");
    expect(normalizeWhatsappPhone("5804165803792")).toBe("584165803792");
  });

  it("normaliza celulares colombianos locales (10 dígitos empezando en 3) a 57", () => {
    expect(normalizeWhatsappPhone("3001234567")).toBe("573001234567");
  });

  it("respeta números que ya incluyen código de país", () => {
    expect(normalizeWhatsappPhone("+58 412 889 0835")).toBe("584128890835");
    expect(normalizeWhatsappPhone("00573101234567")).toBe("573101234567");
    expect(normalizeWhatsappPhone("+1 (305) 555-1234")).toBe("13055551234");
  });

  it("arma enlace wa.me con el número internacional", () => {
    const url = buildWaLink("04242010106", "Hola Abraham");
    expect(url).toBe("https://wa.me/584242010106?text=Hola%20Abraham");
  });
});
