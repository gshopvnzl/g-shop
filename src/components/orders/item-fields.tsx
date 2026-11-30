import { Field, Input, Textarea } from "@/components/ui/input";

type Item = {
  title?: string; productUrl?: string | null; store?: string | null; size?: string | null; color?: string | null;
  variant?: string | null; quantity?: number; unitPrice?: string; notes?: string | null;
};

export function ItemFields({ item }: { item?: Item }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Título" className="sm:col-span-2"><Input name="title" required defaultValue={item?.title ?? ""} /></Field>
      <Field label="Enlace del producto" className="sm:col-span-2"><Input name="productUrl" type="url" defaultValue={item?.productUrl ?? ""} placeholder="https://…" /></Field>
      <Field label="Tienda"><Input name="store" defaultValue={item?.store ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cantidad"><Input name="quantity" type="number" min={1} required defaultValue={item?.quantity ?? 1} /></Field>
        <Field label="Precio unitario"><Input name="unitPrice" inputMode="decimal" required defaultValue={item?.unitPrice ?? ""} placeholder="0.00" /></Field>
      </div>
      <Field label="Talla"><Input name="size" defaultValue={item?.size ?? ""} /></Field>
      <Field label="Color"><Input name="color" defaultValue={item?.color ?? ""} /></Field>
      <Field label="Otra variante"><Input name="variant" defaultValue={item?.variant ?? ""} /></Field>
      <Field label="Notas"><Textarea name="notes" className="min-h-[40px]" defaultValue={item?.notes ?? ""} /></Field>
    </div>
  );
}
