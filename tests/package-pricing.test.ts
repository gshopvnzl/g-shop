import { describe, expect, it } from "vitest";
import { computePackageQuote, currencySign, resolvePackageQuote } from "@/lib/package-pricing";

describe("tarifas generales por bodega: Colombia (kg €), China (CBM $) y USA (ft³ $)", () => {
  it("Colombia: calcula por kilo en € (EUR) y convierte el total a $ (USD)", () => {
    const q = computePackageQuote({
      rateUnit: "KG",
      weightKg: "0.96",
      ratePerKg: "10",
      rateCurrency: "EUR",
      exchangeToUsd: "1.10",
      originCode: "COLOMBIA",
    });
    expect(q).not.toBeNull();
    expect(q?.sign).toBe("€");
    expect(q?.unitLabel).toBe("kg");
    expect(q?.sourceTotal).toBe("9.60");
    expect(q?.ratePerUnitUsd).toBe("11.00");
    expect(q?.totalUsd).toBe("10.56");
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
    expect(direct?.totalUsd).toBe("60.00");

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
    expect(fromDims?.totalUsd).toBe("24.00");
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
    expect(direct?.totalUsd).toBe("50.00");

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
    expect(fromDims?.totalUsd).toBe("20.00");
  });

  it("aplica siempre la tarifa general vigente en Ajustes para todos los clientes", () => {
    const origins = [
      { code: "COLOMBIA", rateUnit: "KG", rateCurrency: "EUR", ratePerKg: "12.00", usdExchangeRate: "1.08" },
      { code: "CHINA", rateUnit: "CBM", rateCurrency: "USD", ratePerKg: "450.00", usdExchangeRate: "1" },
      { code: "USA", rateUnit: "CUFT", rateCurrency: "USD", ratePerKg: "22.00", usdExchangeRate: "1" },
    ];
    const colQuote = resolvePackageQuote({ origin: "COLOMBIA", weightKg: "1" }, origins);
    expect(colQuote?.sign).toBe("€");
    expect(colQuote?.sourceTotal).toBe("12.00");
    expect(colQuote?.totalUsd).toBe("12.96");

    const cnQuote = resolvePackageQuote({ origin: "CHINA", volumeAmount: "0.2" }, origins);
    expect(cnQuote?.totalUsd).toBe("90.00");

    const usQuote = resolvePackageQuote({ origin: "USA", volumeAmount: "3" }, origins);
    expect(usQuote?.totalUsd).toBe("66.00");
    expect(usQuote?.isPreferential).toBe(false);

    // Si se asigna una tarifa preferencial manual al paquete (ej. $600/CBM en vez de $450/CBM o $620 en vez de $710), prima la preferencial
    const prefChina = resolvePackageQuote({ origin: "CHINA", volumeAmount: "0.2", ratePerKg: "350.00" }, origins);
    expect(prefChina?.totalUsd).toBe("70.00");
    expect(prefChina?.isPreferential).toBe(true);

    expect(currencySign("EUR")).toBe("€");
    expect(currencySign("USD")).toBe("$");
  });
});
