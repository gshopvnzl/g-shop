import { describe, expect, it } from "vitest";
import { computePackageQuote, currencySign, resolvePackageQuote } from "@/lib/package-pricing";

describe("cotización automática por peso (package-pricing)", () => {
  it("calcula en $ (USD) para EE.UU. y China", () => {
    const q = computePackageQuote({
      weightKg: "1.5",
      ratePerKg: "18",
      rateCurrency: "USD",
      originCode: "USA",
    });
    expect(q).not.toBeNull();
    expect(q?.sign).toBe("$");
    expect(q?.rateCurrency).toBe("USD");
    expect(q?.ratePerKg).toBe("18.00");
    expect(q?.totalUsd).toBe("27.00");
  });

  it("calcula en € (EUR) para Colombia y convierte el total a $ (USD)", () => {
    const q = computePackageQuote({
      weightKg: "0.96",
      ratePerKg: "10",
      rateCurrency: "EUR",
      exchangeToUsd: "1.10",
      originCode: "COLOMBIA",
    });
    expect(q).not.toBeNull();
    expect(q?.sign).toBe("€");
    expect(q?.rateCurrency).toBe("EUR");
    expect(q?.sourceTotal).toBe("9.60");
    expect(q?.ratePerKgUsd).toBe("11.00");
    expect(q?.totalUsd).toBe("10.56");
  });

  it("devuelve null si falta peso o tarifa", () => {
    expect(computePackageQuote({ weightKg: "", ratePerKg: "15", rateCurrency: "USD" })).toBeNull();
    expect(computePackageQuote({ weightKg: "2.0", ratePerKg: "", rateCurrency: "USD" })).toBeNull();
  });

  it("resuelve usando la tarifa del país en Ajustes cuando el paquete aún no tenía tarifa guardada", () => {
    const origins = [
      { code: "COLOMBIA", rateCurrency: "EUR", ratePerKg: "12.00", usdExchangeRate: "1.08" },
      { code: "CHINA", rateCurrency: "USD", ratePerKg: "20.00", usdExchangeRate: "1" },
    ];
    const colQuote = resolvePackageQuote({ origin: "COLOMBIA", weightKg: "1" }, origins);
    expect(colQuote?.sign).toBe("€");
    expect(colQuote?.sourceTotal).toBe("12.00");
    expect(colQuote?.totalUsd).toBe("12.96");
    expect(currencySign("EUR")).toBe("€");
    expect(currencySign("USD")).toBe("$");
  });
});
