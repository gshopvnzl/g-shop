import { describe, expect, it } from "vitest";
import { computePackageQuote, currencySign, formatMultiCurrencyTotal, resolvePackageQuote } from "@/lib/package-pricing";

describe("tarifas generales por bodega: Colombia (kg €), China (CBM $) y USA (ft³ $)", () => {
  it("Colombia: calcula por kilo directamente en € sin conversión", () => {
    const q = computePackageQuote({
      rateUnit: "KG",
      weightKg: "0.96",
      ratePerKg: "10",
      rateCurrency: "EUR",
      originCode: "COLOMBIA",
    });
    expect(q).not.toBeNull();
    expect(q?.sign).toBe("€");
    expect(q?.unitLabel).toBe("kg");
    expect(q?.sourceTotal).toBe("9.60");
    expect(q?.formattedTotal).toBe("€9.60");
  });

  it("China: calcula por CBM en $ tanto con CBM directo como con medidas en cm", () => {
    const direct = computePackageQuote({
      rateUnit: "CBM",
      volumeAmount: "0.15",
      ratePerKg: "400",
      rateCurrency: "USD",
      originCode: "CHINA",
    });
    expect(direct?.unitLabel).toBe("CBM");
    expect(direct?.sign).toBe("$");
    expect(direct?.formattedTotal).toBe("$60.00");

    // 50 × 40 × 30 cm = 60,000 cm³ = 0.06 CBM × $400 = $24.00
    const fromDims = computePackageQuote({
      rateUnit: "CBM",
      lengthCm: "50",
      widthCm: "40",
      heightCm: "30",
      ratePerKg: "400",
      rateCurrency: "USD",
      originCode: "CHINA",
    });
    expect(fromDims?.quantity).toBe("0.06");
    expect(fromDims?.formattedTotal).toBe("$24.00");
  });

  it("Estados Unidos: calcula por pie cúbico (ft³) en $ tanto directo como con medidas en cm", () => {
    const direct = computePackageQuote({
      rateUnit: "CUFT",
      volumeAmount: "2.5",
      ratePerKg: "20",
      rateCurrency: "USD",
      originCode: "USA",
    });
    expect(direct?.unitLabel).toBe("ft³");
    expect(direct?.sign).toBe("$");
    expect(direct?.formattedTotal).toBe("$50.00");

    // 30.48 × 30.48 × 30.48 cm = 1.00 ft³ × $20 = $20.00
    const fromDims = computePackageQuote({
      rateUnit: "CUFT",
      lengthCm: "30.48",
      widthCm: "30.48",
      heightCm: "30.48",
      ratePerKg: "20",
      rateCurrency: "USD",
      originCode: "USA",
    });
    expect(fromDims?.quantity).toBe("1");
    expect(fromDims?.formattedTotal).toBe("$20.00");
  });

  it("aplica tarifa general o preferencial y formatea totales por moneda sin convertir", () => {
    const origins = [
      { code: "COLOMBIA", rateUnit: "KG", rateCurrency: "EUR", ratePerKg: "12.00" },
      { code: "CHINA", rateUnit: "CBM", rateCurrency: "USD", ratePerKg: "450.00" },
      { code: "USA", rateUnit: "CUFT", rateCurrency: "USD", ratePerKg: "22.00" },
    ];
    const colQuote = resolvePackageQuote({ origin: "COLOMBIA", weightKg: "1" }, origins);
    expect(colQuote?.formattedTotal).toBe("€12.00");

    const cnQuote = resolvePackageQuote({ origin: "CHINA", volumeAmount: "0.2" }, origins);
    expect(cnQuote?.formattedTotal).toBe("$90.00");

    const usQuote = resolvePackageQuote({ origin: "USA", volumeAmount: "3" }, origins);
    expect(usQuote?.formattedTotal).toBe("$66.00");
    expect(usQuote?.isPreferential).toBe(false);

    const prefChina = resolvePackageQuote({ origin: "CHINA", volumeAmount: "0.2", ratePerKg: "350.00" }, origins);
    expect(prefChina?.formattedTotal).toBe("$70.00");
    expect(prefChina?.isPreferential).toBe(true);

    expect(formatMultiCurrencyTotal(0, 167.64)).toBe("€167.64");
    expect(formatMultiCurrencyTotal(153.36, 0)).toBe("$153.36");
    expect(formatMultiCurrencyTotal(153.36, 167.64)).toBe("$153.36 + €167.64");
    expect(currencySign("EUR")).toBe("€");
    expect(currencySign("USD")).toBe("$");
  });
});
