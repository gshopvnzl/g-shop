import { describe, expect, it } from "vitest";
import { parsePositive, parseWeightRange } from "@/lib/package-filters";

describe("filtro de peso", () => {
  it("interpreta rangos y valores sueltos", () => {
    expect(parseWeightRange("10-50")).toEqual({ min: 10, max: 50 });
    expect(parseWeightRange(" 10 - 50 ")).toEqual({ min: 10, max: 50 });
    expect(parseWeightRange("2,5-7,5")).toEqual({ min: 2.5, max: 7.5 });
    expect(parseWeightRange("10")).toEqual({ min: 10 });
    expect(parseWeightRange("-50")).toEqual({ max: 50 });
    expect(parseWeightRange("50-10")).toEqual({ min: 10, max: 50 }); // invierte si vienen al revés
  });
  it("ignora entradas inválidas", () => {
    expect(parseWeightRange("")).toBeNull();
    expect(parseWeightRange("abc")).toBeNull();
    expect(parseWeightRange("1-2-3")).toBeNull();
    expect(parseWeightRange("-")).toBeNull();
  });
  it("parsePositive", () => {
    expect(parsePositive("30")).toBe(30);
    expect(parsePositive("12,5")).toBe(12.5);
    expect(parsePositive("0")).toBeUndefined();
    expect(parsePositive("x")).toBeUndefined();
    expect(parsePositive(undefined)).toBeUndefined();
  });
});
