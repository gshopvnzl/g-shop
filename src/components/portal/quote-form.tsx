"use client";
import { useState } from "react";
import { MessageCircle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { MAX_QUOTE_ITEMS, buildQuoteWhatsAppUrl, quoteSchema } from "@/lib/whatsapp-quote";

type Props = { businessPhone: string | null; prefill?: { name?: string; clientCode?: string } };
type Row = { url: string; quantity: string; notes: string };
const empty = (): Row => ({ url: "", quantity: "1", notes: "" });

export function QuoteForm({ businessPhone, prefill }: Props) {
  const [name, setName] = useState(prefill?.name ?? "");
  const [items, setItems] = useState<Row[]>([empty()]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const patch = (i: number, p: Partial<Row>) => setItems((s) => s.map((r, k) => (k === i ? { ...r, ...p } : r)));

  // La URL se arma de forma SÍNCRONA dentro del onClick: Safari/iOS bloquea ventanas abiertas tras un await.
  function send() {
    setError(null);
    if (!businessPhone) return setError("El negocio aún no configuró su número de WhatsApp.");
    const parsed = quoteSchema.safeParse({
      name,
      clientCode: prefill?.clientCode || undefined,
      items: items.map((r) => ({ url: r.url, quantity: r.quantity, notes: r.notes || undefined })),
      notes: notes || undefined,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Revisa los datos");
    window.open(buildQuoteWhatsAppUrl(businessPhone, parsed.data), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-5">
      <Field label="Tu nombre">
        <Input data-tour="q-name" value={name} onChange={(e) => setName(e.target.value)} readOnly={!!prefill?.name} autoComplete="name" />
      </Field>
      {prefill?.clientCode ? (
        <p className="text-sm text-muted-foreground">Tu código de cliente <strong className="font-mono text-foreground">{prefill.clientCode}</strong> irá incluido en el mensaje.</p>
      ) : null}

      {items.map((r, i) => (
        <fieldset key={i} data-tour={i === 0 ? "q-product" : undefined} className="space-y-3 rounded-md border bg-card p-4">
          <legend className="px-1 text-sm font-medium">Producto {i + 1}</legend>
          <Field label="Enlace del producto">
            <Input type="url" value={r.url} onChange={(e) => patch(i, { url: e.target.value })} placeholder="https://…" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Cantidad"><Input type="number" min={1} value={r.quantity} onChange={(e) => patch(i, { quantity: e.target.value })} /></Field>
            <Field label="Talla, color u otros detalles" className="col-span-2">
              <Input value={r.notes} onChange={(e) => patch(i, { notes: e.target.value })} />
            </Field>
          </div>
          {items.length > 1 ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setItems((s) => s.filter((_, k) => k !== i))}>
              <Trash2 className="h-4 w-4" /> Quitar
            </Button>
          ) : null}
        </fieldset>
      ))}

      {items.length < MAX_QUOTE_ITEMS ? (
        <Button type="button" data-tour="q-add" variant="outline" size="sm" onClick={() => setItems((s) => [...s, empty()])}>
          <Plus className="h-4 w-4" /> Añadir otro producto
        </Button>
      ) : null}

      <Field label="Observaciones (opcional)"><Textarea data-tour="q-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="button" data-tour="q-send" size="lg" className="w-full bg-emerald-600 text-white hover:bg-emerald-700" onClick={send}>
        <MessageCircle className="h-5 w-5" /> Solicitar cotización por WhatsApp
      </Button>
    </div>
  );
}
