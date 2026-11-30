"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, CheckCircle2, Loader2 } from "lucide-react";
import { saveWarehouseTariff } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import {
  RATE_CURRENCIES,
  RATE_UNITS,
  computePackageQuote,
  currencySign,
  defaultUnitForOrigin,
  normalizeRateCurrency,
  normalizeRateUnit,
  unitShortLabel,
  type RateCurrency,
  type RateUnit,
} from "@/lib/package-pricing";
import type { SerializedOrigin } from "@/services/origins.service";

function presetForOrigin(o: SerializedOrigin): { unit: RateUnit; currency: RateCurrency; isFixedPreset: boolean } {
  const code = o.code.toUpperCase();
  if (code === "COLOMBIA") return { unit: "KG", currency: "EUR", isFixedPreset: true };
  if (code === "CHINA") return { unit: "CBM", currency: "USD", isFixedPreset: true };
  if (code === "USA") return { unit: "CUFT", currency: "USD", isFixedPreset: true };
  return {
    unit: normalizeRateUnit(o.rateUnit ?? defaultUnitForOrigin(code), code),
    currency: normalizeRateCurrency(o.rateCurrency, code),
    isFixedPreset: false,
  };
}

export function WarehouseTariffCard({ origins }: { origins: SerializedOrigin[] }) {
  const router = useRouter();
  const selectable = origins.filter((o) => o.isActive && o.code !== "OTHER");
  const list = selectable.length > 0 ? selectable : origins;

  const initial = list.find((o) => o.code === "COLOMBIA") ?? list[0];
  const [selectedId, setSelectedId] = useState<string>(initial?.id ?? "");
  const current = list.find((o) => o.id === selectedId) ?? list[0];

  const preset = current ? presetForOrigin(current) : { unit: "KG" as RateUnit, currency: "USD" as RateCurrency, isFixedPreset: false };

  const [rateUnit, setRateUnit] = useState<RateUnit>(preset.unit);
  const [rateCurrency, setRateCurrency] = useState<RateCurrency>(preset.currency);
  const [ratePerKg, setRatePerKg] = useState<string>(current?.ratePerKg ?? "");
  const [usdExchangeRate, setUsdExchangeRate] = useState<string>(
    current?.usdExchangeRate && current.usdExchangeRate !== "1"
      ? current.usdExchangeRate
      : preset.currency === "EUR"
        ? "1.08"
        : "1",
  );

  const [pending, startTransition] = useTransition();
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  function selectWarehouse(id: string) {
    setSelectedId(id);
    setOkMsg(null);
    setErrMsg(null);
    const next = list.find((o) => o.id === id);
    if (!next) return;
    const p = presetForOrigin(next);
    setRateUnit(p.unit);
    setRateCurrency(p.currency);
    setRatePerKg(next.ratePerKg ?? "");
    setUsdExchangeRate(
      next.usdExchangeRate && next.usdExchangeRate !== "1"
        ? next.usdExchangeRate
        : p.currency === "EUR"
          ? "1.08"
          : "1",
    );
  }

  if (!current) return null;

  const sign = currencySign(rateCurrency);
  const uLabel = unitShortLabel(rateUnit);
  const unitFullLabel =
    rateUnit === "KG"
      ? "Kilo (kg)"
      : rateUnit === "CBM"
        ? "Metro Cúbico (CBM)"
        : "Pie Cúbico (ft³)";

  const preview = ratePerKg
    ? computePackageQuote({
        rateUnit,
        weightKg: "1",
        volumeAmount: "1",
        ratePerKg,
        rateCurrency,
        exchangeToUsd: usdExchangeRate,
        originCode: current.code,
      })
    : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOkMsg(null);
    setErrMsg(null);
    startTransition(async () => {
      const res = await saveWarehouseTariff({
        originId: current.id,
        rateUnit,
        rateCurrency,
        ratePerKg,
        usdExchangeRate,
      });
      if (!res.ok) {
        setErrMsg(res.error);
        return;
      }
      setOkMsg(
        res.ratePerKg
          ? `Tarifa de Bodega ${res.label} guardada: ${currencySign(res.rateCurrency)}${Number(res.ratePerKg).toFixed(2)} / ${unitShortLabel(res.rateUnit)}.`
          : `Se limpió la tarifa de Bodega ${res.label}.`,
      );
      router.refresh();
    });
  }

  return (
    <Card className="border-brand/35 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-brand-strong" />
          Tarifa general por Bodega
        </CardTitle>
        <CardDescription>
          Elige la bodega para asignar su tarifa general (aplica a todos los clientes):{" "}
          <strong>Colombia por Kilo (€ → $)</strong>, <strong>China por CBM ($)</strong> y{" "}
          <strong>Estados Unidos por Pie Cúbico ft³ ($)</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Botones rápidos por bodega mostrando su estado actual */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          {list.map((o) => {
            const p = presetForOrigin(o);
            const active = o.id === current.id;
            const oSign = currencySign(p.currency);
            const oUnit = unitShortLabel(p.unit);
            const oQuote = o.ratePerKg
              ? computePackageQuote({
                  rateUnit: p.unit,
                  weightKg: "1",
                  volumeAmount: "1",
                  ratePerKg: o.ratePerKg,
                  rateCurrency: p.currency,
                  exchangeToUsd: o.usdExchangeRate,
                  originCode: o.code,
                })
              : null;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => selectWarehouse(o.id)}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? "border-brand bg-accent/55 ring-2 ring-brand/30"
                    : "border-border bg-background hover:bg-muted/50"
                }`}
              >
                <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Bodega {o.label}
                </span>
                <span className="font-mono text-sm font-bold text-foreground">
                  {oQuote ? (
                    <>
                      {oSign}
                      {oQuote.ratePerUnit} / {oUnit}
                      {p.currency === "EUR" ? (
                        <span className="ml-1 text-xs font-semibold text-emerald-800">
                          (${oQuote.ratePerUnitUsd}/{oUnit})
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-xs font-normal text-muted-foreground">
                      Sin asignar ({oSign}/{oUnit})
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Formulario dinámico según la bodega elegida */}
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-muted/25 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Bodega seleccionada">
              <Select value={current.id} onChange={(e) => selectWarehouse(e.target.value)}>
                {list.map((o) => {
                  const p = presetForOrigin(o);
                  return (
                    <option key={o.id} value={o.id}>
                      Bodega {o.label} — por {unitShortLabel(p.unit)} ({currencySign(p.currency)})
                    </option>
                  );
                })}
              </Select>
            </Field>

            <Field
              label={`Tarifa por ${unitFullLabel} (${sign}/${uLabel})`}
              hint={
                rateCurrency === "EUR"
                  ? `Monto en Euros (€) por cada ${uLabel}.`
                  : `Monto en Dólares ($) por cada ${uLabel}.`
              }
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-muted-foreground">
                  {sign}
                </span>
                <Input
                  value={ratePerKg}
                  onChange={(e) => setRatePerKg(e.target.value)}
                  inputMode="decimal"
                  placeholder={rateCurrency === "EUR" ? "12.00" : rateUnit === "CBM" ? "450.00" : "22.00"}
                  className="pl-8 font-mono text-base font-semibold"
                />
              </div>
            </Field>

            {rateCurrency === "EUR" ? (
              <Field label="Tasa € → $ (cuántos $ vale 1 €)" hint="Para mostrar el precio en dólares ($).">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-muted-foreground">
                    $
                  </span>
                  <Input
                    value={usdExchangeRate}
                    onChange={(e) => setUsdExchangeRate(e.target.value)}
                    inputMode="decimal"
                    placeholder="1.08"
                    className="pl-8 font-mono text-base"
                  />
                </div>
              </Field>
            ) : (
              <div className="flex flex-col justify-end pb-1">
                <p className="rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground">
                  Unidad activa: <strong className="text-foreground">{unitFullLabel}</strong> · Moneda:{" "}
                  <strong className="text-foreground">$ Dólares (USD)</strong>
                </p>
              </div>
            )}

            {!preset.isFixedPreset ? (
              <>
                <Field label="Unidad de cobro">
                  <Select value={rateUnit} onChange={(e) => setRateUnit(e.target.value as RateUnit)}>
                    {RATE_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Moneda">
                  <Select value={rateCurrency} onChange={(e) => setRateCurrency(e.target.value as RateCurrency)}>
                    {RATE_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </>
            ) : null}
          </div>

          {preview ? (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50/90 px-3.5 py-2 text-xs text-emerald-950 sm:text-sm">
              Vista previa en <strong>Bodega {current.label}</strong>: cada{" "}
              <strong className="font-mono">1 {uLabel}</strong> cobrará{" "}
              <strong className="font-mono">
                {sign}
                {preview.ratePerUnit}
              </strong>
              {rateCurrency === "EUR" ? (
                <>
                  {" "}
                  → equivalente al cliente: <strong className="font-mono">${preview.totalUsd}</strong>
                </>
              ) : null}
            </div>
          ) : null}

          {okMsg ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{okMsg}</span>
            </p>
          ) : null}

          {errMsg ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {errMsg}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Guardar tarifa de Bodega {current.label}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
