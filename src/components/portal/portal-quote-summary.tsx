import Link from "next/link";
import Decimal from "decimal.js";
import { MessageCircle, Receipt } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import type { OriginOption } from "@/lib/constants";
import { lastFourTracking } from "@/lib/package-labels";
import type { PackageQuote } from "@/lib/package-pricing";
import { buildWaLink } from "@/lib/whatsapp";

export type QuotedPackageSummaryItem = {
  id: string;
  trackingCode: string;
  description: string | null;
  origin: string;
  quote: PackageQuote;
};

export function PortalQuoteSummary({
  items,
  pendingWeightCount = 0,
  clientCode,
  whatsappNumber,
  origins,
}: {
  items: QuotedPackageSummaryItem[];
  pendingWeightCount?: number;
  clientCode: string;
  whatsappNumber: string | null;
  origins?: OriginOption[];
}) {
  if (items.length === 0) return null;

  const totalUsd = items
    .reduce((acc, it) => acc.plus(new Decimal(it.quote.totalUsd)), new Decimal(0))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);

  const eurItems = items.filter((it) => it.quote.rateCurrency === "EUR");
  const totalEurPart =
    eurItems.length > 0
      ? eurItems
          .reduce((acc, it) => acc.plus(new Decimal(it.quote.sourceTotal)), new Decimal(0))
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toFixed(2)
      : null;

  const lines = items.map(
    (it) =>
      `• Guía …${lastFourTracking(it.trackingCode)} (${it.trackingCode}): ${it.quote.weightKg} kg × ${it.quote.sign}${it.quote.ratePerKg}/kg = $${it.quote.totalUsd}${
        it.quote.rateCurrency === "EUR" ? ` (€${it.quote.sourceTotal})` : ""
      }`,
  );

  const waMessage = [
    `Hola, soy el cliente #${clientCode}.`,
    `Quiero consultar los métodos de pago o enviar comprobante por mi cotización de envío:`,
    ...lines,
    `Total a pagar: $${totalUsd}${totalEurPart && eurItems.length === items.length ? ` (€${totalEurPart})` : ""}`,
  ].join("\n");

  const waUrl = whatsappNumber ? buildWaLink(whatsappNumber, waMessage) : null;

  return (
    <section
      aria-label="Cotización de envío lista"
      className="rounded-2xl border border-emerald-300/80 bg-gradient-to-br from-emerald-50/90 via-card to-card p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-900">
            <Receipt className="h-3.5 w-3.5" /> Cotización de envío lista
          </span>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
            Resumen y total a pagar de tus paquetes
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Calculado automáticamente según el peso registrado y la tarifa de cada país.
            {pendingWeightCount > 0
              ? ` (${pendingWeightCount} ${pendingWeightCount === 1 ? "paquete aún pendiente" : "paquetes aún pendientes"} por pesar).`
              : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-300 bg-white px-5 py-3 text-right shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Precio total a pagar
          </p>
          <p className="font-display text-2xl font-extrabold tabular-nums text-emerald-800 sm:text-3xl">
            ${totalUsd}
          </p>
          {totalEurPart ? (
            <p className="font-mono text-xs font-semibold text-amber-800">
              {eurItems.length === items.length
                ? `Equivalente origen: €${totalEurPart}`
                : `Incluye €${totalEurPart} de Colombia`}
            </p>
          ) : null}
        </div>
      </div>

      <ul className="mt-4 divide-y rounded-xl border bg-card/95 text-sm">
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
                <p className="font-mono text-xs text-muted-foreground">
                  {q.weightKg} kg × {q.sign}{q.ratePerKg}/kg
                  {q.rateCurrency === "EUR" ? ` ($${q.ratePerKgUsd}/kg)` : ""}
                </p>
              </div>

              <div className="text-right">
                <span className="font-display text-base font-bold tabular-nums text-emerald-800">
                  ${q.totalUsd}
                </span>
                {q.rateCurrency === "EUR" ? (
                  <span className="block font-mono text-xs text-muted-foreground">
                    €{q.sourceTotal}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {waUrl ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            ¿Listo para pagar o tienes dudas? Escríbenos para consultar los métodos de pago disponibles o enviar tu comprobante.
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
