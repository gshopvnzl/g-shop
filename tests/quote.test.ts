import { describe, expect, it } from "vitest";
import { buildQuoteMessage, buildQuoteWhatsAppUrl, quoteSchema } from "@/lib/whatsapp-quote";

const base = {
  name: "María Pérez",
  clientCode: "GS-1042",
  items: [
    { url: "https://www.zara.com/vestido", quantity: 2, notes: "talla M, azul" },
    { url: "https://www.amazon.com/dp/B000", quantity: 1 },
  ],
  notes: "Lo necesito antes del 20.",
};

describe("cotización por WhatsApp", () => {
  it("arma un mensaje limpio con saltos de línea", () => {
    const msg = buildQuoteMessage(quoteSchema.parse(base));
    expect(msg).toContain("*Solicitud de cotización*");
    expect(msg).toContain("Cliente: María Pérez (GS-1042)");
    expect(msg).toContain("1) https://www.zara.com/vestido\n   Cantidad: 2\n   Detalles: talla M, azul");
    expect(msg).toContain("2) https://www.amazon.com/dp/B000\n   Cantidad: 1");
    expect(msg).toContain("*Observaciones:* Lo necesito antes del 20.");
  });

  it("genera la URL de wa.me con el texto codificado", () => {
    const url = buildQuoteWhatsAppUrl("+58 412-111-2233", quoteSchema.parse(base));
    expect(url.startsWith("https://wa.me/584121112233?text=")).toBe(true);
    expect(url).toContain("%0A"); // saltos de línea
    expect(url).not.toContain(" ");
  });

  it("valida enlaces, cantidades y mínimo de productos", () => {
    expect(quoteSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(quoteSchema.safeParse({ ...base, items: [{ url: "no-es-url", quantity: 1 }] }).success).toBe(false);
    expect(quoteSchema.safeParse({ ...base, items: [{ url: "https://a.com/x", quantity: 0 }] }).success).toBe(false);
  });
});
