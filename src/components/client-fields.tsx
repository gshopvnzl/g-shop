import { Field, Input, Textarea } from "@/components/ui/input";

type ClientData = {
  name?: string | null; firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null;
  profile?: {
    nationalId?: string | null; clientCode?: string | null;
    whatsapp?: string | null; instagram?: string | null; addressLine1?: string | null; addressLine2?: string | null;
    city?: string | null; state?: string | null; country?: string | null; postalCode?: string | null;
    deliveryNotes?: string | null; stylePreferences?: string | null; internalNotes?: string | null; sizes?: unknown;
  } | null;
};

export function ClientFields({ client }: { client?: ClientData }) {
  const p = client?.profile;
  const sizes = (p?.sizes ?? {}) as { top?: string; bottom?: string; shoe?: string };
  // Clientes antiguos solo tienen `name`: lo partimos para precargar el formulario
  const [legacyFirst, ...legacyRest] = (client?.name ?? "").split(" ");
  const firstName = client?.firstName ?? legacyFirst ?? "";
  const lastName = client?.lastName ?? legacyRest.join(" ");
  return (
    <div className="space-y-6">
      <fieldset data-tour="client-contact" className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-semibold">Contacto</legend>
        {p?.clientCode ? (
          <p className="sm:col-span-2 text-sm text-muted-foreground">Código de cliente: <strong className="font-mono text-foreground">{p.clientCode}</strong></p>
        ) : null}
        <Field label="Nombre"><Input name="firstName" required defaultValue={firstName} /></Field>
        <Field label="Apellido"><Input name="lastName" required defaultValue={lastName} /></Field>
        <Field label="Cédula de identidad" hint="Ej: V-12345678"><Input name="nationalId" required defaultValue={p?.nationalId ?? ""} /></Field>
        <div className="hidden sm:block" />
        <Field label="Correo"><Input name="email" type="email" defaultValue={client?.email ?? ""} /></Field>
        <Field label="Teléfono" hint="Con código de país, solo dígitos. Ej: 584121234567"><Input name="phone" inputMode="tel" defaultValue={client?.phone ?? ""} /></Field>
        <Field label="WhatsApp (si es distinto)"><Input name="whatsapp" inputMode="tel" defaultValue={p?.whatsapp ?? ""} /></Field>
        <Field label="Instagram"><Input name="instagram" defaultValue={p?.instagram ?? ""} placeholder="@usuario" /></Field>
      </fieldset>

      <fieldset data-tour="client-address" className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-semibold">Dirección de entrega</legend>
        <Field label="Dirección" className="sm:col-span-2"><Input name="addressLine1" defaultValue={p?.addressLine1 ?? ""} /></Field>
        <Field label="Complemento" className="sm:col-span-2"><Input name="addressLine2" defaultValue={p?.addressLine2 ?? ""} /></Field>
        <Field label="Ciudad"><Input name="city" defaultValue={p?.city ?? ""} /></Field>
        <Field label="Estado / Provincia"><Input name="state" defaultValue={p?.state ?? ""} /></Field>
        <Field
          label="País / Región"
          hint={!p?.clientCode ? "Asigna código regional automático: Venezuela (VE), Colombia (CO), Estados Unidos (US), China (CN)…" : undefined}
        >
          <Input name="country" list="client-region-countries" defaultValue={p?.country ?? "Venezuela"} placeholder="Venezuela, Colombia, Estados Unidos, China…" />
          <datalist id="client-region-countries">
            <option value="Venezuela" />
            <option value="Colombia" />
            <option value="Estados Unidos" />
            <option value="China" />
            <option value="Panamá" />
            <option value="España" />
            <option value="México" />
          </datalist>
        </Field>
        <Field label="Código postal"><Input name="postalCode" defaultValue={p?.postalCode ?? ""} /></Field>
        <Field label="Indicaciones de entrega" className="sm:col-span-2"><Textarea name="deliveryNotes" defaultValue={p?.deliveryNotes ?? ""} /></Field>
      </fieldset>

      <fieldset data-tour="client-style" className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-lg font-semibold">Gustos y tallas</legend>
        <Field label="Talla superior"><Input name="sizeTop" defaultValue={sizes.top ?? ""} placeholder="M" /></Field>
        <Field label="Talla inferior"><Input name="sizeBottom" defaultValue={sizes.bottom ?? ""} placeholder="30" /></Field>
        <Field label="Calzado"><Input name="sizeShoe" defaultValue={sizes.shoe ?? ""} placeholder="38" /></Field>
        <Field label="Gustos, marcas y estilos favoritos" className="sm:col-span-3"><Textarea name="stylePreferences" defaultValue={p?.stylePreferences ?? ""} /></Field>
        <Field label="Notas internas (el cliente nunca las ve)" className="sm:col-span-3"><Textarea name="internalNotes" defaultValue={p?.internalNotes ?? ""} /></Field>
      </fieldset>
    </div>
  );
}
