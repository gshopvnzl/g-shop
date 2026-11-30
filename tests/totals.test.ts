import { describe, expect, it } from "vitest";
import { calculateTotals, paymentState } from "@/lib/totals";

const base = {
  feeType: "PERCENT" as const, feeValue: "10", shippingCost: "0", taxesAmount: "0",
  commissionsAmount: "0", discountAmount: "0", paidAmount: "0",
};

describe("calculateTotals", () => {
  it("suma ítems + tarifa % + envío + impuestos + comisiones − descuento", () => {
    const t = calculateTotals({
      ...base,
      shippingCost: "5", taxesAmount: "1", commissionsAmount: "0.50", discountAmount: "2",
      items: [
        { quantity: 2, unitPrice: "10.00", status: "APPROVED" },
        { quantity: 1, unitPrice: "5.50", status: "APPROVED" },
      ],
    });
    expect(t.subtotal.toFixed(2)).toBe("25.50");
    expect(t.feeAmount.toFixed(2)).toBe("2.55");
    expect(t.total.toFixed(2)).toBe("32.55");
  });

  it("soporta tarifa fija", () => {
    const t = calculateTotals({ ...base, feeType: "FIXED", feeValue: "12", items: [{ quantity: 1, unitPrice: "100", status: "PENDING" }] });
    expect(t.feeAmount.toFixed(2)).toBe("12.00");
    expect(t.total.toFixed(2)).toBe("112.00");
  });

  it("excluye ítems rechazados y sin stock", () => {
    const t = calculateTotals({
      ...base,
      items: [
        { quantity: 1, unitPrice: "50", status: "APPROVED" },
        { quantity: 1, unitPrice: "30", status: "REJECTED" },
        { quantity: 1, unitPrice: "20", status: "UNAVAILABLE" },
      ],
    });
    expect(t.subtotal.toFixed(2)).toBe("50.00");
  });

  it("redondea half-up a 2 decimales sin errores de coma flotante", () => {
    const t = calculateTotals({ ...base, items: [{ quantity: 3, unitPrice: "3.35", status: "PENDING" }] });
    expect(t.subtotal.toFixed(2)).toBe("10.05");
    expect(t.feeAmount.toFixed(2)).toBe("1.01"); // 1.005 → 1.01
  });

  it("calcula saldo pendiente y no baja de 0", () => {
    const items = [{ quantity: 1, unitPrice: "100", status: "APPROVED" }];
    expect(calculateTotals({ ...base, items, paidAmount: "40" }).balanceDue.toFixed(2)).toBe("70.00");
    expect(calculateTotals({ ...base, items, paidAmount: "500" }).balanceDue.toFixed(2)).toBe("0.00");
  });
});

describe("paymentState", () => {
  it("clasifica el estado de pago", () => {
    expect(paymentState("100", "0")).toBe("UNPAID");
    expect(paymentState("100", "30")).toBe("PARTIAL");
    expect(paymentState("100", "100")).toBe("PAID");
    expect(paymentState("100", "120")).toBe("OVERPAID");
  });
});
