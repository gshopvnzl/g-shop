import { describe, expect, it } from "vitest";
import { resolveTemplate } from "@/lib/address-template";
import { OTHER_CITY, VE_CITIES } from "@/lib/ve-geo";
import { VE_STATES } from "@/lib/constants";

const vars = { code: "GS-1042", name: "María Pérez", phone: "04121112233", city: "Caracas", state: "Distrito Capital", address: "Av. Principal", date: "8 nov 2026" };

describe("plantilla de dirección del almacén", () => {
  it("integra el código y los datos del cliente en la dirección", () => {
    const t = "{name} {code}\nSuite {code}\n收件人: {name}\n电话: {phone}";
    expect(resolveTemplate(t, vars)).toBe("María Pérez GS-1042\nSuite GS-1042\n收件人: María Pérez\n电话: 04121112233");
  });
  it("deja las variables desconocidas tal cual", () => {
    expect(resolveTemplate("{code} {otra}", vars)).toBe("GS-1042 {otra}");
  });
});

describe("estados y ciudades de Venezuela", () => {
  it("todos los estados tienen ciudades y no hay estados sobrantes", () => {
    for (const s of VE_STATES) expect(VE_CITIES[s]?.length, s).toBeGreaterThan(0);
    expect(Object.keys(VE_CITIES).sort()).toEqual([...VE_STATES].sort());
  });
  it("no repite ciudades dentro de un estado y el marcador «otra» no choca con ninguna", () => {
    for (const [s, cities] of Object.entries(VE_CITIES)) {
      expect(new Set(cities).size, s).toBe(cities.length);
      expect(cities).not.toContain(OTHER_CITY);
    }
  });
});
