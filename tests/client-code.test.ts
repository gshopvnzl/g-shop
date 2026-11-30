import { describe, expect, it } from "vitest";
import { parseClientCode } from "@/lib/client-code";
import { isValidNationalId, nationalIdCandidates, normalizeNationalId } from "@/lib/national-id";

describe("parseClientCode", () => {
  it("acepta varias formas de escribir el código", () => {
    expect(parseClientCode("GS-1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("gs 1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("gs1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("1042")).toBe("GS-1042"); // prefijo por defecto
  });
  it("no confunde una cédula (7+ dígitos) con un código", () => {
    expect(parseClientCode("12345678")).toBeNull();
    expect(parseClientCode("V12345678")).toBeNull();
  });
  it("rechaza prefijos de otro negocio", () => {
    expect(parseClientCode("XX-1042")).toBeNull();
    expect(parseClientCode("AB-1042", "AB")).toBe("AB-1042");
  });
});

describe("cédula", () => {
  it("normaliza y valida", () => {
    expect(normalizeNationalId("v-12.345.678")).toBe("V12345678");
    expect(normalizeNationalId("12345678")).toBe("V12345678");
    expect(isValidNationalId("V12345678")).toBe(true);
    expect(isValidNationalId("X123")).toBe(false);
  });
  it("busca V y E cuando solo hay dígitos", () => {
    expect(nationalIdCandidates("12345678")).toEqual(["V12345678", "E12345678"]);
    expect(nationalIdCandidates("e-8765432")).toEqual(["E8765432"]);
  });
});
