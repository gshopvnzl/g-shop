import { describe, expect, it } from "vitest";
import { TRANSITIONS, assertTransition, type TransitionCtx } from "@/services/order-transitions";

const ctx = (over: Partial<TransitionCtx> = {}): TransitionCtx => ({
  status: "DRAFT",
  items: [{ status: "PENDING" }],
  total: "100",
  paidAmount: "0",
  balanceDue: "100",
  depositPercent: "100",
  ...over,
});

describe("máquina de estados", () => {
  it("define las transiciones permitidas", () => {
    expect(TRANSITIONS.DRAFT).toEqual(["QUOTED", "CANCELLED"]);
    expect(TRANSITIONS.DELIVERED).toEqual([]);
  });

  it("rechaza saltos inválidos", () => {
    expect(() => assertTransition("DELIVERED", ctx())).toThrow();
    expect(() => assertTransition("PURCHASED", ctx({ status: "QUOTED" }))).toThrow();
  });

  it("no cotiza sin productos activos", () => {
    expect(() => assertTransition("QUOTED", ctx({ items: [{ status: "REJECTED" }] }))).toThrow(/productos/);
    expect(() => assertTransition("QUOTED", ctx())).not.toThrow();
  });

  it("exige el anticipo para aprobar (salvo force)", () => {
    const q = ctx({ status: "QUOTED", items: [{ status: "APPROVED" }], paidAmount: "50" });
    expect(() => assertTransition("APPROVED", q)).toThrow(/anticipo/);
    expect(() => assertTransition("APPROVED", { ...q, force: true })).not.toThrow();
    expect(() => assertTransition("APPROVED", { ...q, depositPercent: "50" })).not.toThrow();
  });

  it("exige todos los ítems comprados para pasar a PURCHASED", () => {
    const a = ctx({ status: "APPROVED", items: [{ status: "PURCHASED" }, { status: "APPROVED" }] });
    expect(() => assertTransition("PURCHASED", a)).toThrow(/sin marcar/);
    const ok = ctx({ status: "APPROVED", items: [{ status: "PURCHASED" }, { status: "UNAVAILABLE" }] });
    expect(() => assertTransition("PURCHASED", ok)).not.toThrow();
  });

  it("no entrega con saldo pendiente (salvo force)", () => {
    const t = ctx({ status: "IN_TRANSIT", balanceDue: "10" });
    expect(() => assertTransition("DELIVERED", t)).toThrow(/saldo/);
    expect(() => assertTransition("DELIVERED", { ...t, force: true })).not.toThrow();
    expect(() => assertTransition("DELIVERED", { ...t, balanceDue: "0" })).not.toThrow();
  });
});
