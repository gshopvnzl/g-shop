"use client";
import { useState } from "react";
import { Calculator } from "lucide-react";
import { Field, Input } from "@/components/ui/input";
import type { OriginOption } from "@/lib/constants";
import {
  computePackageQuote,
  computeVolumeFromCm,
  currencySign,
  defaultUnitForOrigin,
  normalizeRateCurrency,
  normalizeRateUnit,
  unitShortLabel,
} from "@/lib/package-pricing";

export function PackageRateCalculator({
  originCode,
  origins,
  defaultWeightKg = "",
  defaultVolumeAmount = "",
  defaultLengthCm = "",
  defaultWidthCm = "",
  defaultHeightCm = "",
  autoFocusMeasure = false,
}: {
  originCode: string;
  origins: OriginOption[];
  defaultWeightKg?: string | null;
  defaultVolumeAmount?: string | null;
  defaultLengthCm?: string | null;
  defaultWidthCm?: string | null;
  defaultHeightCm?: string | null;
  autoFocusMeasure?: boolean;
}) {
  const [weightKg, setWeightKg] = useState<string>(defaultWeightKg ?? "");
  const [volumeAmount, setVolumeAmount] = useState<string>(defaultVolumeAmount ?? "");
  const [lengthCm, setLengthCm] = useState<string>(defaultLengthCm ?? "");
  const [widthCm, setWidthCm] = useState<string>(defaultWidthCm ?? "");
  const [heightCm, setHeightCm] = useState<string>(defaultHeightCm ?? "");

  const cfg = origins.find((o) => o.code.toUpperCase() === originCode.toUpperCase());
  const originLabel = cfg?.label ?? originCode;
  const rateUnit = normalizeRateUnit(cfg?.rateUnit ?? defaultUnitForOrigin(originCode), originCode);
  const rateCurrency = normalizeRateCurrency(cfg?.rateCurrency, originCode);
  const ratePerUnit = cfg?.ratePerKg ?? null;
  const exchangeToUsd = cfg?.usdExchangeRate ?? (rateCurrency === "EUR" ? "1.08" : "1");

  const sign = currencySign(rateCurrency);
  const uLabel = unitShortLabel(rateUnit);

  const autoVolume =
    rateUnit !== "KG" ? computeVolumeFromCm(lengthCm, widthCm, heightCm, rateUnit) : null;
  const autoVolumePlaceholder = autoVolume
    ? rateUnit === "CBM"
      ? autoVolume.toFixed(4)
      : autoVolume.toFixed(2)
    : rateUnit === "CBM"
      ? "Ej: 0.1200"
      : "Ej: 2.50";

  const quote = computePackageQuote({
    rateUnit,
    weightKg,
    volumeAmount,
    lengthCm,
    widthCm,
    heightCm,
    ratePerKg: ratePerUnit,
    rateCurrency,
    exchangeToUsd,
    originCode,
  });

  const oneUnitPreview = ratePerUnit
    ? computePackageQuote({
        rateUnit,
        weightKg: "1",
        volumeAmount: "1",
        ratePerKg: ratePerUnit,
        rateCurrency,
        exchangeToUsd,
        originCode,
      })
    : null;

  return (
    <div className="space-y-3.5 rounded-xl border border-brand/35 bg-accent/25 p-4 sm:col-span-2">
      {/* Encabezado con la tarifa general oficial de la bodega seleccionada */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
          <Calculator className="h-4 w-4 text-brand-strong" />
          Bodega {originLabel} · Cobro por {rateUnit === "KG" ? "Kilo (kg)" : rateUnit === "CBM" ? "Metro Cúbico (CBM)" : "Pie Cúbico (ft³)"}
        </span>

        {oneUnitPreview ? (
          <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-900">
            Tarifa oficial: {sign}{oneUnitPreview.ratePerUnit} / {uLabel}
            {rateCurrency === "EUR" ? ` (≈ $${oneUnitPreview.ratePerUnitUsd} / ${uLabel})` : ""}
          </span>
        ) : (
          <span className="rounded-md border border-dashed bg-card px-2.5 py-0.5 text-xs text-muted-foreground">
            Configura la tarifa de {originLabel} en Ajustes
          </span>
        )}
      </div>

      {/* Campos de medida/peso (todos opcionales) */}
      <div className={`grid gap-3 ${rateUnit === "KG" ? "sm:grid-cols-4" : "sm:grid-cols-2"}`}>
        {rateUnit !== "KG" ? (
          <Field
            label={rateUnit === "CBM" ? "Volumen en CBM (opcional)" : "Volumen en Pies Cúbicos ft³ (opcional)"}
            hint={
              autoVolume && !volumeAmount.trim()
                ? `Calculado por medidas: ${autoVolumePlaceholder} ${uLabel}`
                : "Escríbelo directo o deja que se calcule con Largo × Ancho × Alto."
            }
          >
            <Input
              name="volumeAmount"
              inputMode="decimal"
              value={volumeAmount}
              onChange={(e) => setVolumeAmount(e.target.value)}
              placeholder={autoVolumePlaceholder}
              autoFocus={autoFocusMeasure}
              className="font-mono"
            />
          </Field>
        ) : null}

        <Field
          label="Peso en kg (opcional)"
          className={rateUnit === "KG" ? "sm:col-span-1" : ""}
        >
          <Input
            name="weightKg"
            inputMode="decimal"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="Ej: 0.96"
            autoFocus={autoFocusMeasure && rateUnit === "KG"}
            className="font-mono"
          />
        </Field>

        {rateUnit === "KG" ? (
          <>
            <Field label="Largo cm (opcional)">
              <Input name="lengthCm" inputMode="decimal" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Ancho cm (opcional)">
              <Input name="widthCm" inputMode="decimal" value={widthCm} onChange={(e) => setWidthCm(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Alto cm (opcional)">
              <Input name="heightCm" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="font-mono" />
            </Field>
          </>
        ) : null}
      </div>

      {rateUnit !== "KG" ? (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Largo cm (opcional)">
            <Input name="lengthCm" inputMode="decimal" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Ancho cm (opcional)">
            <Input name="widthCm" inputMode="decimal" value={widthCm} onChange={(e) => setWidthCm(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Alto cm (opcional)">
            <Input name="heightCm" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="font-mono" />
          </Field>
        </div>
      ) : null}

      {/* Resultado en vivo de la cotización automática */}
      {quote ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50/95 px-3.5 py-2.5 text-sm text-emerald-950">
          <div className="font-mono text-xs sm:text-sm">
            <strong>{quote.quantity} {quote.unitLabel}</strong> × <strong>{sign}{quote.ratePerUnit}/{quote.unitLabel}</strong>
            {quote.rateCurrency === "EUR" ? (
              <span>
                {" "}
                (${quote.ratePerUnitUsd}/{quote.unitLabel}) = <strong>€{quote.sourceTotal}</strong> →
              </span>
            ) : (
              <span> =</span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium text-emerald-800">Total al cliente:</span>
            <span className="font-display text-lg font-extrabold text-emerald-900">
              ${quote.totalUsd}
            </span>
            {quote.rateCurrency === "EUR" ? (
              <span className="font-mono text-xs font-semibold text-emerald-800">
                (€{quote.sourceTotal})
              </span>
            ) : null}
          </div>
        </div>
      ) : oneUnitPreview ? (
        <p className="text-xs text-muted-foreground">
          {rateUnit === "KG"
            ? `Al ingresar el peso en kg se calculará automáticamente el total a ${sign}${oneUnitPreview.ratePerUnit}/kg${rateCurrency === "EUR" ? ` ($${oneUnitPreview.ratePerUnitUsd}/kg)` : ""}.`
            : `Ingresa ${rateUnit === "CBM" ? "el CBM" : "los pies cúbicos (ft³)"} o las medidas en cm para calcular automáticamente el total a $${oneUnitPreview.ratePerUnit}/${uLabel}.`}
        </p>
      ) : null}
    </div>
  );
}
