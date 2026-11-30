import { ChevronDown, MapPin, User } from "lucide-react";
import { CopyButton } from "@/components/portal/copy-button";

type Props = { client: { fullName: string; clientCode: string; phone: string; email: string; address: string; city: string; state: string } };

/** «Mis datos de entrega»: lo que tu agente de compras tiene registrado para enviarte tus pedidos. */
export function DeliveryDetails({ client }: Props) {
  return (
    <details data-tour="c-delivery" className="group rounded-2xl border bg-card/90 shadow-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <span className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide">
          <MapPin className="h-5 w-5 text-brand" /> Datos de entrega
        </span>
        <span className="flex items-center gap-2 text-sm font-semibold uppercase text-muted-foreground">
          <User className="h-4 w-4" /> Ver mis datos de perfil
          <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
        </span>
      </summary>

      <div className="space-y-5 border-t px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary px-5 py-4 text-primary-foreground">
          <div>
            <p className="text-xs uppercase tracking-wide text-primary-foreground/70">Tu Código de Cliente</p>
            <p className="font-mono text-3xl font-semibold tracking-wide">{client.clientCode}</p>
            <p className="text-xs text-primary-foreground/70">Compártelo cuando nos escribas para que te identifiquemos al instante.</p>
          </div>
          <CopyButton text={client.clientCode} label="Copiar código" variant="secondary" />
        </div>

        <dl className="grid gap-x-6 gap-y-3 rounded-xl border bg-background p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd className="font-medium">{client.fullName}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Teléfono</dt><dd className="font-medium">{client.phone || "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Correo</dt><dd className="font-medium">{client.email || "—"}</dd></div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Dirección de entrega</dt>
            <dd className="font-medium">{[client.address, client.city, client.state].filter(Boolean).join(", ") || "—"}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">¿Algo cambió? Actualízalo en «Perfil y datos» (arriba) para que tus próximos envíos lleguen bien.</p>
      </div>
    </details>
  );
}
