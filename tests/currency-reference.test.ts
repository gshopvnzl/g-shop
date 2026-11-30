import { describe, expect, it } from "vitest";
import { normalizeReference, referenceAmount } from "@/lib/currency-reference";

describe("moneda de referencia de una orden", () => {
  it("el caso del error: USD con referencia USD y tasa 1000 NO produce referencia", () => {
    expect(referenceAmount("1370.00", "USD", "USD", "1000")).toBeNull();
    expect(normalizeReference("USD", "USD", "1000")).toEqual({ localCurrency: null, exchangeRate: null });
  });
  it("sin tasa, con tasa 0, negativa, 1 o texto: no hay referencia", () => {
    for (const rate of [undefined, null, "", "0", "-5", "1", "1.000000", "abc"]) {
      expect(referenceAmount("100", "USD", "VES", rate), String(rate)).toBeNull();
    }
  });
  it("sin moneda de referencia: no hay referencia aunque haya tasa", () => {
    expect(referenceAmount("100", "USD", null, "36.5")).toBeNull();
    expect(referenceAmount("100", "USD", "", "36.5")).toBeNull();
  });
  it("con moneda distinta y tasa válida: calcula y conserva la moneda", () => {
    expect(referenceAmount("100", "USD", "VES", "36.5")).toEqual({ amount: "3650.00", currency: "VES" });
    expect(referenceAmount("37.50", "USD", "COP", "4100,5")).toEqual({ amount: "153768.75", currency: "COP" });
  });
  it("normalizeReference guarda la tasa con 6 decimales", () => {
    expect(normalizeReference("USD", "VES", "36,5")).toEqual({ localCurrency: "VES", exchangeRate: "36.500000" });
  });
});
