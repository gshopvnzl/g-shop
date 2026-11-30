import { describe, expect, it } from "vitest";
import { getPackageStatusLabel, getPackageStatusSteps } from "@/lib/package-labels";
import { PACKAGE_STATUS_LABEL } from "@/lib/constants";

describe("etiquetas de estado según el origen", () => {
  it("USA: paso 2 «En bodega / Aduana USA»", () => {
    expect(getPackageStatusSteps("USA")).toEqual(["Por recibir", "En bodega / Aduana USA", "En tránsito", "En Venezuela / Destino", "Entregado"]);
  });
  it("China: paso 2 «En aduana / China»", () => {
    expect(getPackageStatusSteps("CHINA")).toEqual(["Por recibir", "En aduana / China", "En tránsito", "En Venezuela / Destino", "Entregado"]);
  });
  it("Otro: paso 2 «En bodega / Aduana origen»", () => {
    expect(getPackageStatusLabel("RECEIVED_AT_WAREHOUSE", "OTHER")).toBe("En bodega / Aduana origen");
  });
  it("solo cambia el paso 2; los demás pasos son iguales en todos los orígenes", () => {
    for (const s of ["PRE_ALERT", "IN_TRANSIT", "READY_FOR_PICKUP", "DELIVERED"] as const) {
      expect(getPackageStatusLabel(s, "USA")).toBe(getPackageStatusLabel(s, "CHINA"));
      expect(getPackageStatusLabel(s, "OTHER")).toBe(getPackageStatusLabel(s, "CHINA"));
    }
  });
  it("por defecto usa China (compatibilidad con registros anteriores)", () => {
    expect(getPackageStatusLabel("RECEIVED_AT_WAREHOUSE")).toBe("En aduana / China");
  });
  it("las etiquetas NEUTRAS (filtros y contadores) engloban todos los orígenes", () => {
    expect(PACKAGE_STATUS_LABEL.RECEIVED_AT_WAREHOUSE).toBe("En aduana / Origen");
  });
});
