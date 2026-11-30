"use client";
import { useEffect, useState } from "react";
import { Calculator } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/input";
import type { OriginOption } from "@/lib/constants";
import {
  RATE_CURRENCIES,
  computePackageQuote,
  currencySign,
  normalizeRateCurrency,
  type RateCurrency,
} from "@/lib/package-pricing";

export function PackageRateCalculator({
  originCode,
  origins,
  defaultWeightKg = "",
  defaultRatePerKg,
  defaultRateCurrency,
  defaultExchangeToUsd,
  autoFocusWeight = false,
}: {
  originCode: string;
  origins: OriginOption[];
  defaultWeightKg?: string | null;
  defaultRatePerKg?: string | null;
  defaultRateCurrency?: string | null;
  defaultExchangeToUsd?: string | null;
  autoFocusWeight?: boolean;
}) {
  const findOrigin = (code: string) => origins.find((o) => o.code.toUpperCase() === code.toUpperCase());
  const initialOrigin = findOrigin(originCode);

  const [weightKg, setWeightKg] = useState<string>(defaultWeightKg ?? "");
  const [rateCurrency, setRateCurrency] = useState<RateCurrency>(() =>
    normalizeRateCurrency(defaultRateCurrency ?? initialOrigin?.rateCurrency, originCode),
  );
  const [ratePerKg, setRatePerKg] = useState<string>(
    defaultRatePerKg ?? initialOrigin?.ratePerKg ?? "",
  );
  const [exchangeToUsd, setExchangeToUsd] = useState<string>(
    defaultExchangeToUsd ?? initialOrigin?.usdExchangeRate ?? (originCode.toUpperCase() === "COLOMBIA" ? "1.08" : "1"),
  );
  const [dirtyRate, setDirtyRate] = useState<boolean>(Boolean(defaultRatePerKg));

  // Al cambiar el país de origen en el formulario, precarga la moneda y tarifa de ese país (salvo que la hayan editado a mano)
  useEffect(() => {
    const cfg = origins.find((o) => o.code.toUpperCase() === originCode.toUpperCase());
    const nextCurrency = normalizeRateCurrency(cfg?.rateCurrency, originCode);
    setRateCurrency(nextCurrency);
    setExchangeToUsd(cfg?.usdExchangeRate ?? (nextCurrency === "EUR" ? "1.08" : "1"));
    if (!dirtyRate) {
      setRatePerKg(cfg?.ratePerKg ?? "");
    }
  }, [originCode, origins, dirtyRate]);

  const sign = currencySign(rateCurrency);
  const quote = computePackageQuote({
    weightKg,
    ratePerKg,
    rateCurrency,
    exchangeToUsd,
    originCode,
  });

  const rateOnlyPreview =
    !quote && ratePerKg
      ? computePackageQuote({
          weightKg: "1",
          ratePerKg,
          rateCurrency,
          exchangeToUsd,
          originCode,
        })
      : null;

  return (
    <div className="space-y-3 rounded-xl border border-brand/30 bg-accent/25 p-3.5 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
          <Calculator className="h-4 w-4 text-brand-strong" />
          Peso y tarifa por kilo ({sign} → $)
        </span>
        {rateCurrency === "EUR" ? (
          <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
            Origen en Euros (€) → cotiza también en Dólares ($)
          </span>
        ) : null}
      </div>

      <div className={`grid gap-3 ${rateCurrency === "EUR" ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        <Field label="Peso en kg (opcional)">
          <Input
            name="weightKg"
            inputMode="decimal"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="Ej: 0.96"
            autoFocus={autoFocusWeight}
            className="font-mono"
          />
        </Field>

        <Field label="Moneda">
          <Select
            name="rateCurrency"
            value={rateCurrency}
            onChange={(e) => {
              const next = e.target.value as RateCurrency;
              setRateCurrency(next);
              if (next === "EUR" && (!exchangeToUsd || exchangeToUsd === "1")) {
                setExchangeToUsd("1.08");
              }
            }}
          >
            {RATE_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={`Tarifa por kilo (${sign}/kg)`}>
          <Input
            name="ratePerKg"
            inputMode="decimal"
            value={ratePerKg}
            onChange={(e) => {
              setDirtyRate(true);
              setRatePerKg(e.target.value);
            }}
            placeholder={rateCurrency === "EUR" ? "€0.00" : "$0.00"}
            className="font-mono"
          />
        </Field>

        {rateCurrency === "EUR" ? (
          <Field label="Tasa (1 € = $ USD)">
            <Input
              name="rateExchangeToUsd"
              inputMode="decimal"
              value={exchangeToUsd}
              onChange={(e) => setExchangeToUsd(e.target.value)}
              placeholder="1.08"
              className="font-mono"
            />
          </Field>
        ) : (
          <input type="hidden" name="rateExchangeToUsd" value="1" />
        )}
      </div>

      {quote ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 text-sm text-emerald-950">
          <div className="font-mono text-xs sm:text-sm">
            <strong>{quote.weightKg} kg</strong> × <strong>{sign}{quote.ratePerKg}/kg</strong>
            {quote.rateCurrency === "EUR" ? (
              <span>
                {" "}
                (${quote.ratePerKgUsd}/kg) = <strong>€{quote.sourceTotal}</strong> →
              </span>
            ) : (
              <span> =</span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium text-emerald-800">Total a pagar:</span>
            <span className="font-display text-lg font-bold text-emerald-900">
              ${quote.totalUsd}
            </span>
            {quote.rateCurrency === "EUR" ? (
              <span className="font-mono text-xs font-semibold text-emerald-800">
                (€{quote.sourceTotal})
              </span>
            ) : null}
          </div>
        </div>
      ) : rateOnlyPreview ? (
        <p className="text-xs text-muted-foreground">
          Tarifa activa: <strong className="font-mono text-foreground">{sign}{rateOnlyPreview.ratePerKg}/kg</strong>
          {rateCurrency === "EUR" ? (
            <> (<strong className="font-mono text-foreground">${rateOnlyPreview.ratePerKgUsd}/kg</strong>)</>
          ) : null}
          . Ingresa el peso cuando lo tengas para generar la cotización automática del cliente.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Puedes definir la tarifa fija de este país en <strong>Ajustes → Países / Orígenes</strong> o escribirla aquí directamente.
        </p>
      )}
    </div>
  );
}
