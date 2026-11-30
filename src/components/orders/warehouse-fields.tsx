import { Field, Input, Textarea } from "@/components/ui/input";
import { TEMPLATE_VARIABLES } from "@/lib/address-template";

type W = { label?: string; country?: string | null; addressTemplate?: string };

export function WarehouseFields({ w }: { w?: W }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre del almacén"><Input name="label" required defaultValue={w?.label ?? ""} placeholder="China (Guangzhou)" /></Field>
        <Field label="País"><Input name="country" defaultValue={w?.country ?? ""} placeholder="China" /></Field>
      </div>
      <Field label="Dirección del almacén" hint={`Es la que el cliente copia. Debe incluir {code} para que el almacén identifique su paquete. Variables: ${TEMPLATE_VARIABLES.join(" ")}`}>
        <Textarea name="addressTemplate" required defaultValue={w?.addressTemplate ?? ""} className="min-h-[140px] font-mono text-sm" placeholder={"{name} {code}\nNo. 88 Baiyun Avenue, Warehouse B\nBaiyun District, Guangzhou, Guangdong 510000\nChina\nTel: +86 000 0000 0000"} />
      </Field>
    </div>
  );
}
