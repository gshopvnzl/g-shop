import Link from "next/link";
import Decimal from "decimal.js";
import { BellRing, MessageCircle } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import type { OriginOption } from "@/lib/constants";
import { lastFourTracking } from "@/lib/package-labels";
import type { PackageQuote } from "@/lib/package-pricing";
import { buildWaLink } from "@/lib/whatsapp";

export type ActivePortalAlertItem = {
  id: string;
  trackingCode: string;
  description: string | null;
  store: string | null;
  origin: string;
  quote: PackageQuote | null;
};

export function PortalQuoteSummary({
  items,
  clientCode,
  whatsappNumber,
  origins,
}: {
  items: ActivePortalAlertItem[];
  clientCode: string;
  whatsappNumber: string | null;
  origins?: OriginOption[];
}) {
  if (items.length === 0) return null;

  const quotedItems = items.filter((it): it is ActivePortalAlertItem & { quote: PackageQuote } => it.quote !== null);
  const pendingItems = items.filter((it) => it.quote === null);

  const totalUsd =
    quotedItems.length > 0
      ? quotedItems
          .reduce((acc, it) => acc.plus(new Decimal(it.quote.totalUsd)), new Decimal(0))
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toFixed(2)
      : null;

  const eurItems = quotedItems.filter((it) => it.quote.rateCurrency === "EUR");
  const totalEurPart =
    eurItems.length > 0
      ? eurItems
          .reduce((acc, it) => acc.plus(new Decimal(it.quote.sourceTotal)), new Decimal(0))
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toFixed(2)
      : null;

  const lines = items.map((it) => {
    const base = `• Guía …${lastFourTracking(it.trackingCode)} (${it.trackingCode})`;
    if (!it.quote) return `${base}: pendiente de peso/volumen`;
    return `${base}: ${it.quote.quantity} ${it.quote.unitLabel} × ${it.quote.sign}${it.quote.ratePerUnit}/${it.quote.unitLabel} = $${it.quote.totalUsd}${
      it.quote.rateCurrency === "EUR" ? ` (€${it.quote.sourceTotal})` : ""
    }`;
  });

  const waMessage = [
    `Hola, soy el cliente #${clientCode}.`,
    totalUsd
      ? `Quiero consultar los métodos de pago o enviar comprobante por mis paquetes en bodega:`
      : `Quiero consultar sobre mi paquete recién registrado en bodega:`,
    ...lines,
    ...(totalUsd
      ? [
          `Total a pagar: $${totalUsd}${
            totalEurPart && eurItems.length === quotedItems.length ? ` (€${totalEurPart})` : ""
          }`,
        ]
      : []),
  ].join("\n");

  const waUrl = whatsappNumber ? buildWaLink(whatsappNumber, waMessage) : null;

  return (
    <section
      role="region"
      aria-label="Aviso de paquete y total a pagar"
      className="relative overflow-hidden rounded-2xl border-2 border-emerald-400/90 bg-gradient-to-br from-emerald-50 via-card to-amber-50/40 p-5 shadow-md sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
            <BellRing className="h-3.5 w-3.5" />
            {items.length === 1 ? "Aviso: Tienes 1 paquete en curso" : `Aviso: Tienes ${items.length} paquetes en curso`}
          </span>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
            {totalUsd ? "Tu paquete ya fue registrado · Revisa tu total a pagar" : "Tu paquete ya fue registrado en bodega"}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {totalUsd
              ? "Cotización calculada automáticamente según la tarifa oficial de la bodega de origen."
              : "Apenas bodega registre el peso o volumen de tu paquete verás aquí mismo el monto exacto a pagar."}
            {pendingItems.length > 0 && totalUsd
              ? ` (${pendingItems.length} ${pendingItems.length === 1 ? "paquete aún por medir/pesar" : "paquetes aún por medir/pesar"}).`
              : ""}
          </p>
        </div>

        {totalUsd ? (
          <div className="rounded-2xl border-2 border-emerald-300 bg-white px-5 py-3 text-right shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
              Total a pagar
            </p>
            <p className="font-display text-2xl font-extrabold tabular-nums text-emerald-700 sm:text-3xl">
              ${totalUsd}
            </p>
            {totalEurPart ? (
              <p className="font-mono text-xs font-semibold text-amber-800">
                {eurItems.length === quotedItems.length
                  ? `Tarifa Colombia: €${totalEurPart}`
                  : `Incluye €${totalEurPart} (Colombia)`}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <ul className="mt-4 divide-y rounded-xl border bg-card/95 text-sm shadow-sm">
        {items.map((it) => {
          const q = it.quote;
          const last4 = lastFourTracking(it.trackingCode);
          return (
            <li key={it.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/portal/paquetes/${it.id}`} className="font-semibold hover:text-primary hover:underline">
                    {it.description ?? it.trackingCode}
                  </Link>
                  <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                    Últ. 4: {last4}
                  </span>
                  <OriginBadge origin={it.origin} origins={origins} />
                </div>
                {q ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    {q.quantity} {q.unitLabel} × {q.sign}{q.ratePerUnit}/{q.unitLabel}
                    {q.rateCurrency === "EUR" ? ` ($${q.ratePerUnitUsd}/${q.unitLabel})` : ""}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Guía <span className="font-mono">{it.trackingCode}</span>
                    {it.store ? ` · ${it.store}` : ""} · Pendiente por pesar/medir
                  </p>
                )}
              </div>

              <div className="text-right">
                {q ? (
                  <>
                    <span className="font-display text-base font-bold tabular-nums text-emerald-800">
                      ${q.totalUsd}
                    </span>
                    {q.rateCurrency === "EUR" ? (
                      <span className="block font-mono text-xs text-muted-foreground">
                        €{q.sourceTotal}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                    Por calcular
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {waUrl ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            ¿Necesitas consultar los métodos de pago o enviar tu comprobante? Habla directo con un asesor por WhatsApp.
          </p>
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Hablar con un asesor · Métodos de pago / Comprobante
          </a>
        </div>
      ) : null}
    </section>
  );
}
