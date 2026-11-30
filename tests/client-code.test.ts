import { describe, expect, it } from "vitest";
import {
  findOriginPrefixForCountry,
  formatClientCodeForOrigin,
  formatPrefixWithNumber,
  parseClientCode,
  parseClientNumberOnly,
  regionCodeForCountry,
  sanitizeClientPrefix,
} from "@/lib/client-code";
import { isValidNationalId, nationalIdCandidates, normalizeNationalId } from "@/lib/national-id";

describe("parseClientCode y códigos regionales", () => {
  it("acepta varias formas de escribir el código clásico y regional", () => {
    expect(parseClientCode("GS-1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("gs 1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("gs1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("1042", "GS")).toBe("GS-1042");
    expect(parseClientCode("1042")).toBe("GS-1042"); // prefijo por defecto
    expect(parseClientCode("GS-CO-1042", "GS")).toBe("GS-CO-1042");
    expect(parseClientCode("gs ve 1042", "GS")).toBe("GS-VE-1042");
    expect(parseClientCode("GS-US-1042", "GS")).toBe("GS-US-1042");
    expect(parseClientCode("GS-CN-1042", "GS")).toBe("GS-CN-1042");
    expect(parseClientNumberOnly("1042")).toBe(1042);
    expect(parseClientNumberOnly("12345678")).toBeNull();
  });
  it("genera prefijos regionales por país", () => {
    expect(regionCodeForCountry("Venezuela")).toBe("VE");
    expect(regionCodeForCountry("Colombia")).toBe("CO");
    expect(regionCodeForCountry("Estados Unidos")).toBe("US");
    expect(regionCodeForCountry("USA")).toBe("US");
    expect(regionCodeForCountry("China")).toBe("CN");
    expect(regionCodeForCountry("Panamá")).toBe("PA");
    expect(regionCodeForCountry("")).toBeNull();
  });
  it("no confunde una cédula (7+ dígitos) con un código", () => {
    expect(parseClientCode("12345678")).toBeNull();
    expect(parseClientCode("V12345678")).toBeNull();
  });
  it("rechaza prefijos de otro negocio", () => {
    expect(parseClientCode("XX-1042")).toBeNull();
    expect(parseClientCode("AB-1042", "AB")).toBe("AB-1042");
  });
  it("soporta prefijos independientes por país configurados en Ajustes", () => {
    const origins = [
      { code: "COLOMBIA", label: "Colombia", shortLabel: "Colombia", clientPrefix: "GSC" },
      { code: "USA", label: "Estados Unidos", shortLabel: "USA", clientPrefix: "MIA" },
      { code: "CHINA", label: "China", shortLabel: "China", clientPrefix: "GS-CN" },
    ];
    expect(sanitizeClientPrefix(" gsc- ")).toBe("GSC");
    expect(formatPrefixWithNumber("GSC", 1003)).toBe("GSC-1003");
    expect(formatPrefixWithNumber("GS-CN", 1003)).toBe("GS-CN-1003");
    expect(formatClientCodeForOrigin("GS-1003", 1003, "COLOMBIA", origins)).toBe("GSC-1003");
    expect(formatClientCodeForOrigin("GS-1003", 1003, "USA", origins)).toBe("MIA-1003");
    expect(formatClientCodeForOrigin("GS-1003", 1003, "CHINA", origins)).toBe("GS-CN-1003");
    expect(findOriginPrefixForCountry("Colombia", origins)).toBe("GSC");
    expect(findOriginPrefixForCountry("EE.UU. (Miami)", origins)).toBe("MIA");
    expect(findOriginPrefixForCountry("China (Guangzhou)", origins)).toBe("GS-CN");
    // Buscar por cualquier prefijo de país encuentra el mismo número de cliente
    expect(parseClientNumberOnly("GSC-1003")).toBe(1003);
    expect(parseClientNumberOnly("MIA 1003")).toBe(1003);
    expect(parseClientNumberOnly("GS-CN-1003")).toBe(1003);
    expect(parseClientNumberOnly("V-1234567")).toBeNull();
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
