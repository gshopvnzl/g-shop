import { describe, expect, it } from "vitest";
import { documentSchema, itemSchema, paymentSchema, trackingSchema } from "@/lib/validators";

describe("validadores de seguridad: URLs y archivos", () => {
  it("rechaza esquemas javascript: y data: en trackingUrl y productUrl", () => {
    expect(trackingSchema.safeParse({ trackingUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(trackingSchema.safeParse({ trackingUrl: "data:text/html,<script>alert(1)</script>" }).success).toBe(false);
    expect(trackingSchema.safeParse({ trackingUrl: "https://tracking.example.com/123" }).success).toBe(true);

    expect(
      itemSchema.safeParse({ title: "Camisa", quantity: 1, unitPrice: "10", productUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
    expect(
      itemSchema.safeParse({ title: "Camisa", quantity: 1, unitPrice: "10", productUrl: "https://shein.com/item/1" }).success,
    ).toBe(true);
  });

  it("exige rutas válidas /api/files/<uuid>.<ext> en documentos y comprobantes", () => {
    const validKey = "123e4567-e89b-12d3-a456-426614174000.pdf";
    const validUrl = `/api/files/${validKey}`;

    expect(
      documentSchema.safeParse({
        type: "INVOICE",
        name: "Factura",
        fileUrl: "javascript:alert(1)",
        fileKey: "../../etc/passwd",
        visibleToClient: true,
      }).success,
    ).toBe(false);

    expect(
      documentSchema.safeParse({
        type: "INVOICE",
        name: "Factura",
        fileUrl: validUrl,
        fileKey: validKey,
        visibleToClient: true,
      }).success,
    ).toBe(true);

    // También acepta URLs/claves válidas de Cloudinary (producción)
    expect(
      documentSchema.safeParse({
        type: "INVOICE",
        name: "Factura Cloudinary",
        fileUrl: "https://res.cloudinary.com/demo/raw/upload/v1700000000/gshop/abc-123.pdf",
        fileKey: "raw:gshop/abc-123",
        visibleToClient: true,
      }).success,
    ).toBe(true);

    expect(
      paymentSchema.safeParse({
        orderId: "ord_1",
        amount: "25",
        currency: "USD",
        exchangeRate: "1",
        method: "ZELLE",
        paidAt: "2026-11-29",
        receiptUrl: "https://evil.example/phish",
        receiptKey: "bad-key",
      }).success,
    ).toBe(false);
  });
});
