import Link from "next/link";
import Decimal from "decimal.js";
import { BellRing, CheckCircle2, Clock, MessageCircle } from "lucide-react";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PortalPaymentProofButton, type PortalPaymentAccount } from "@/components/portal/portal-payment-proof-dialog";
import type { OriginOption, PackagePaymentStatus } from "@/lib/constants";
import { lastFourTracking } from "@/lib/package-labels";
import { formatMultiCurrencyTotal, type PackageQuote } from "@/lib/package-pricing";
import { buildWaLink } from "@/lib/whatsapp";

export type ActivePortalAlertItem = {
  id: string;
  trackingCode: string;
  description: string | null;
  store: string | null;
  origin: string;
  quote: PackageQuote | null;
  paymentStatus: PackagePaymentStatus;
};

export function PortalQuoteSummary({
  items,
  clientCode,
  whatsappNumber,
  origins,
  paymentAccounts = [],
}: {
  items: ActivePortalAlertItem[];
  clientCode: string;
  whatsappNumber: string | null;
  origins?: OriginOption[];
  paymentAccounts?: PortalPaymentAccount[];
}) {
  if (items.length === 0) return null;

  const unpaidQuoted = items.filter(
    (it): it is ActivePortalAlertItem & { quote: PackageQuote } => it.quote !== null && it.paymentStatus !== "PAID",
  );
  const unpaidPackageIds = items.filter((it) => it.paymentStatus !== "PAID").map((it) => it.id);
  const pendingItems = items.filter((it) => it.quote === null && it.paymentStatus !== "PAID");

  let usdSum = new Decimal(0);
  let eurSum = new Decimal(0);
  for (const it of unpaidQuoted) {
    if (it.quote.rateCurrency === "EUR") eurSum = eurSum.plus(new Decimal(it.quote.sourceTotal));
    else usdSum = usdSum.plus(new Decimal(it.quote.sourceTotal));
  }
  const formattedGrandTotal = unpaidQuoted.length > 0 ? formatMultiCurrencyTotal(usdSum, eurSum) : null;
  const allPaid = items.every((it) => it.paymentStatus === "PAID");

  const lines = items
    .filter((it) => it.paymentStatus !== "PAID")
    .map((it) => {
      const base = `• Guía …${lastFourTracking(it.trackingCode)} (${it.trackingCode})`;
      if (!it.quote) return `${base}: pendiente de peso/volumen`;
      return `${base}: ${it.quote.quantity} ${it.quote.unitLabel} × ${it.quote.sign}${it.quote.ratePerUnit}/${it.quote.unitLabel} = ${it.quote.formattedTotal}`;
    });

  const waMessage = [
    `Hola, soy el cliente #${clientCode}.`,
    formattedGrandTotal
      ? `Quiero consultar los métodos de pago o enviar comprobante por mis paquetes en bodega:`
      : `Quiero consultar sobre mis paquetes en bodega:`,
    ...lines,
    ...(formattedGrandTotal ? [`Total a pagar: ${formattedGrandTotal}`] : []),
  ].join("\n");

  const waUrl = whatsappNumber ? buildWaLink(whatsappNumber, waMessage) : null;

  return (
    <section
      data-tour="c-payment-summary"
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
            {allPaid
              ? "Tus envíos en curso están pagados ✓"
              : formattedGrandTotal
                ? "Tu paquete ya fue registrado · Revisa tu total a pagar"
                : "Tu paquete ya fue registrado en bodega"}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {allPaid
              ? "Gracias por tu pago. Puedes seguir el avance de tus paquetes aquí abajo."
              : formattedGrandTotal
                ? "Cotización calculada automáticamente según la tarifa oficial de la bodega de origen."
                : "Apenas bodega registre el peso o volumen de tu paquete verás aquí mismo el monto exacto a pagar."}
            {pendingItems.length > 0 && formattedGrandTotal
              ? ` (${pendingItems.length} ${pendingItems.length === 1 ? "paquete aún por medir/pesar" : "paquetes aún por medir/pesar"}).`
              : ""}
          </p>
        </div>

        {formattedGrandTotal ? (
          <div className="rounded-2xl border-2 border-emerald-300 bg-white px-5 py-3 text-right shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
              Total a pagar
            </p>
            <p className="font-display text-2xl font-extrabold tabular-nums text-emerald-700 sm:text-3xl">
              {formattedGrandTotal}
            </p>
          </div>
        ) : allPaid ? (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-100/80 px-4 py-3 text-sm font-bold text-emerald-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" /> Todo pagado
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
                  {it.paymentStatus === "PAID" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Pagado
                    </span>
                  ) : it.paymentStatus === "PROOF_SENT" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                      <Clock className="h-3 w-3" /> Comprobante en revisión
                    </span>
                  ) : null}
                </div>
                {q ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    {q.quantity} {q.unitLabel} × {q.sign}{q.ratePerUnit}/{q.unitLabel}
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
                  <span className={`font-display text-base font-bold tabular-nums ${it.paymentStatus === "PAID" ? "text-muted-foreground line-through" : "text-emerald-800"}`}>
                    {q.formattedTotal}
                  </span>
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

      {!allPaid ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Puedes ver los datos de pago y subir tu comprobante aquí mismo, o escribir directo a un asesor por WhatsApp.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {formattedGrandTotal ? (
              <PortalPaymentProofButton
                packageIds={unpaidPackageIds}
                totalLabel={formattedGrandTotal}
                accounts={paymentAccounts}
              />
            ) : null}
            {waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Hablar con un asesor por WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
