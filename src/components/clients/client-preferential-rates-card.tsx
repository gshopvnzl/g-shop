"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { saveClientPreferentialRates } from "@/actions/clients";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { OriginOption } from "@/lib/constants";
import { currencySign, defaultUnitForOrigin, unitShortLabel } from "@/lib/package-pricing";

export function ClientPreferentialRatesCard({
  clientId,
  origins,
  initialRates,
}: {
  clientId: string;
  origins: OriginOption[];
  initialRates: Record<string, string>;
}) {
  const router = useRouter();
  const [rates, setRates] = useState<Record<string, string>>(initialRates);
  const [pending, startTransition] = useTransition();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCount = Object.values(rates).filter((v) => v.trim() !== "").length;

  function handleSave() {
    setSavedMsg(null);
    setError(null);
    startTransition(async () => {
      const res = await saveClientPreferentialRates(clientId, rates);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRates(res.preferentialRates);
      const n = Object.keys(res.preferentialRates).length;
      setSavedMsg(
        n > 0
          ? `Tarifa preferencial guardada para ${n} bodega(s). Se aplicará automáticamente a todos sus paquetes.`
          : "Se limpiaron las tarifas preferenciales. El cliente usará las tarifas generales de Ajustes.",
      );
      router.refresh();
    });
  }

  return (
    <Card data-tour="client-pref-rates" className="border-amber-300/80 bg-amber-50/20 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Tarifa preferencial del cliente
          </span>
          {activeCount > 0 ? (
            <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-950">
              VIP ({activeCount})
            </span>
          ) : null}
        </CardTitle>
        <CardDescription>
          Asigna una tarifa fija por bodega para este cliente. Se aplicará automáticamente a todos sus envíos sin tener que escribirla en cada paquete. Déjala vacía para usar la tarifa general.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2.5">
          {origins.map((o) => {
            const unit = o.rateUnit ?? defaultUnitForOrigin(o.code);
            const unitLabel = unitShortLabel(unit);
            const currency = o.rateCurrency ?? (o.code === "COLOMBIA" ? "EUR" : "USD");
            const sign = currencySign(currency);
            const generalLabel = o.ratePerKg ? `${sign}${Number(o.ratePerKg).toFixed(2)}/${unitLabel}` : "Sin tarifa general";

            return (
              <div key={o.code} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2">
                <div className="min-w-0 space-y-0.5">
                  <OriginBadge origin={o.code} origins={origins} />
                  <p className="text-[11px] text-muted-foreground">General: {generalLabel}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">{sign}</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={rates[o.code] ?? ""}
                    onChange={(e) => setRates((prev) => ({ ...prev, [o.code]: e.target.value }))}
                    placeholder={o.ratePerKg ? Number(o.ratePerKg).toFixed(2) : "0.00"}
                    aria-label={`Tarifa preferencial para ${o.label}`}
                    className="h-8 w-24 text-right font-mono text-xs"
                  />
                  <span className="w-8 font-mono text-[11px] text-muted-foreground">/{unitLabel}</span>
                </div>
              </div>
            );
          })}
        </div>

        {error ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}

        {savedMsg ? (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{savedMsg}</span>
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-1">
          {activeCount > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => setRates({})}
              className="text-xs text-muted-foreground"
            >
              Limpiar campos
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" size="sm" disabled={pending} onClick={handleSave}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Guardar tarifas VIP
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
