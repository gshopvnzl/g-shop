import type { WarehouseAddress } from "@prisma/client";
import { ChevronDown, Globe2, Tag } from "lucide-react";
import { CopyButton } from "@/components/portal/copy-button";
import { resolveTemplate, type TemplateVars } from "@/lib/address-template";
import { findOriginPrefixForCountry, formatPrefixWithNumber } from "@/lib/client-code";
import type { OriginOption } from "@/lib/constants";
import { buildWaLink } from "@/lib/whatsapp";

type Props = {
  addresses: WarehouseAddress[];
  client: Omit<TemplateVars, "date"> & { clientNumber?: number | null };
  whatsappNumber: string | null;
  origins?: OriginOption[];
};

/** «DATOS DE ENVÍO»: dirección de cada almacén con el Código de Cliente (y prefijo de ese país si se configuró en Ajustes). */
export function WarehouseAddresses({ addresses, client, whatsappNumber, origins }: Props) {
  const dateStr = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" }).format(new Date());

  return (
    <details data-tour="c-shipping" className="group rounded-2xl border bg-card/90 shadow-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <span className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide">
          <Globe2 className="h-5 w-5 text-brand" /> Datos de envío
          {addresses.length > 0 ? <span className="text-sm font-normal normal-case tracking-normal text-muted-foreground">({addresses.map((a) => a.country ?? a.label).join(" / ")})</span> : null}
        </span>
        <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
      </summary>

      <div className="space-y-6 border-t px-5 py-5 sm:px-6">
        <p className="text-sm text-muted-foreground">
          Si tu agente de compras te indica enviar un pedido a nuestro almacén, usa estos datos. Tu Código de Cliente <strong className="font-mono text-foreground">{client.code}</strong> va incluido en cada dirección con el prefijo correspondiente al país. Si necesitas la <strong className="text-foreground">etiqueta de envío</strong>, solicítala por WhatsApp y te la enviamos.
        </p>

        {addresses.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Todavía no hay direcciones publicadas. Escríbenos por WhatsApp y te las enviamos.</p>
        ) : (
          addresses.map((a, idx) => {
            const originPrefix = findOriginPrefixForCountry(a.country ?? a.label, origins);
            const codeForWarehouse =
              originPrefix && client.clientNumber ? formatPrefixWithNumber(originPrefix, client.clientNumber) : client.code;
            const vars: TemplateVars = { ...client, code: codeForWarehouse, date: dateStr };
            const address = resolveTemplate(a.addressTemplate, vars);
            const labelRequest = whatsappNumber
              ? buildWaLink(whatsappNumber, `Hola, soy el cliente #${codeForWarehouse} y necesito mi etiqueta de envío para el almacén de ${a.label}`)
              : null;
            return (
              <article key={a.id} className="space-y-4 rounded-xl border bg-background p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex flex-wrap items-baseline gap-2 font-display text-lg font-bold">
                    {a.label}{a.country ? <span className="text-sm font-normal text-muted-foreground">{a.country}</span> : null}
                  </h3>
                  <span className="rounded-md border border-brand/40 bg-accent/60 px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                    Código: {codeForWarehouse}
                  </span>
                </div>
                <section data-tour={idx === 0 ? "c-wh-address" : undefined} aria-label={`Dirección del almacén ${a.label}`} className="space-y-2">
                  <pre className="whitespace-pre-wrap break-words rounded-lg border bg-card p-4 font-sans text-[15px] leading-relaxed">{address}</pre>
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton text={address} label="Copiar dirección" />
                    {labelRequest ? (
                      <a
                        data-tour={idx === 0 ? "c-wh-label-request" : undefined}
                        href={labelRequest}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3.5 text-sm font-bold text-brand-foreground hover:brightness-105"
                      >
                        <Tag className="h-3.5 w-3.5" /> Solicitar etiqueta por WhatsApp
                      </a>
                    ) : null}
                  </div>
                </section>
              </article>
            );
          })
        )}
      </div>
    </details>
  );
}
