// Módulo puro: sirve en cliente (onClick síncrono, sin bloqueo de popups) y en servidor.
import { z } from "zod";
import { buildWaLink } from "@/lib/whatsapp";

export const MAX_QUOTE_ITEMS = 10;

export const quoteSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  clientCode: z.string().trim().max(20).optional(),
  items: z
    .array(
      z.object({
        url: z.string().trim().url("Cada producto necesita un enlace válido (https://…)").max(500),
        quantity: z.coerce.number().int().min(1, "La cantidad mínima es 1").max(999),
        notes: z.string().trim().max(200).optional(), // talla, color, etc.
      }),
    )
    .min(1, "Agrega al menos un producto")
    .max(MAX_QUOTE_ITEMS),
  notes: z.string().trim().max(500).optional(),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export function buildQuoteMessage(q: QuoteInput) {
  const lines: string[] = [
    "*Solicitud de cotización*",
    `Cliente: ${q.name}${q.clientCode ? ` (${q.clientCode})` : ""}`,
    "",
    "*Productos*",
  ];
  q.items.forEach((it, i) => {
    lines.push(`${i + 1}) ${it.url}`);
    lines.push(`   Cantidad: ${it.quantity}`);
    if (it.notes) lines.push(`   Detalles: ${it.notes}`);
  });
  if (q.notes) lines.push("", `*Observaciones:* ${q.notes}`);
  return lines.join("\n");
}

/** buildWaLink ya aplica encodeURIComponent (saltos de línea incluidos). */
export function buildQuoteWhatsAppUrl(businessPhone: string, q: QuoteInput) {
  return buildWaLink(businessPhone, buildQuoteMessage(q));
}
