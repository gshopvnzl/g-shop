"use client";
import { useState } from "react";
import { Calculator, RotateCcw, Sparkles } from "lucide-react";
import { Field, Input } from "@/components/ui/input";
import type { OriginOption } from "@/lib/constants";
import {
  computePackageQuote,
  computeVolumeFromCm,
  currencySign,
  defaultUnitForOrigin,
  getClientPreferentialRate,
  normalizeRateCurrency,
  normalizeRateUnit,
  unitShortLabel,
} from "@/lib/package-pricing";

export function PackageRateCalculator({
  originCode,
  origins,
  clientPreferentialRates = null,
  defaultWeightKg = "",
  defaultVolumeAmount = "",
  defaultLengthCm = "",
  defaultWidthCm = "",
  defaultHeightCm = "",
  defaultRatePerKg = null,
  autoFocusMeasure = false,
}: {
  originCode: string;
  origins: OriginOption[];
  clientPreferentialRates?: Record<string, string> | null;
  defaultWeightKg?: string | null;
  defaultVolumeAmount?: string | null;
  defaultLengthCm?: string | null;
  defaultWidthCm?: string | null;
  defaultHeightCm?: string | null;
  defaultRatePerKg?: string | null;
  autoFocusMeasure?: boolean;
}) {
  const cfg = origins.find((o) => o.code.toUpperCase() === originCode.toUpperCase());
  const officialRate = cfg?.ratePerKg ?? null;
  const clientVipRate = getClientPreferentialRate(clientPreferentialRates, originCode);
  const baseRate = clientVipRate ?? officialRate;

  const hasInitialPreferential = Boolean(
    defaultRatePerKg && (!baseRate || Number(defaultRatePerKg) !== Number(baseRate)),
  );

  const [weightKg, setWeightKg] = useState<string>(defaultWeightKg ?? "");
  const [volumeAmount, setVolumeAmount] = useState<string>(defaultVolumeAmount ?? "");
  const [lengthCm, setLengthCm] = useState<string>(defaultLengthCm ?? "");
  const [widthCm, setWidthCm] = useState<string>(defaultWidthCm ?? "");
  const [heightCm, setHeightCm] = useState<string>(defaultHeightCm ?? "");

  const [isPreferential, setIsPreferential] = useState<boolean>(hasInitialPreferential);
  const [customRate, setCustomRate] = useState<string>(
    hasInitialPreferential ? (defaultRatePerKg ?? "") : (baseRate ?? ""),
  );

  const originLabel = cfg?.label ?? originCode;
  const rateUnit = normalizeRateUnit(cfg?.rateUnit ?? defaultUnitForOrigin(originCode), originCode);
  const rateCurrency = normalizeRateCurrency(cfg?.rateCurrency, originCode);
  const exchangeToUsd = cfg?.usdExchangeRate ?? (rateCurrency === "EUR" ? "1.08" : "1");

  const sign = currencySign(rateCurrency);
  const uLabel = unitShortLabel(rateUnit);
  const activeRate = isPreferential ? customRate : baseRate;
  const usingClientVip = !isPreferential && Boolean(clientVipRate);
  const isAnyPreferential = isPreferential || usingClientVip;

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
    ratePerKg: activeRate,
    rateCurrency,
    exchangeToUsd,
    originCode,
    isPreferential,
  });

  const oneUnitPreview = activeRate
    ? computePackageQuote({
        rateUnit,
        weightKg: "1",
        volumeAmount: "1",
        ratePerKg: activeRate,
        rateCurrency,
        exchangeToUsd,
        originCode,
      })
    : null;

  return (
    <div className="space-y-3.5 rounded-xl border border-brand/35 bg-accent/25 p-4 sm:col-span-2">
      {/* Encabezado con tarifa general oficial + botón de tarifa preferencial manual */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
          <Calculator className="h-4 w-4 text-brand-strong" />
          Bodega {originLabel} · Cobro por {rateUnit === "KG" ? "Kilo (kg)" : rateUnit === "CBM" ? "Metro Cúbico (CBM)" : "Pie Cúbico (ft³)"}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {!isPreferential ? (
            <>
              {usingClientVip && oneUnitPreview ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-amber-100/90 px-2.5 py-1 font-mono text-xs font-bold text-amber-950 shadow-sm">
                  <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                  Cliente VIP: {sign}{oneUnitPreview.ratePerUnit} / {uLabel}
                </span>
              ) : oneUnitPreview ? (
                <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-900">
                  Tarifa oficial: {sign}{oneUnitPreview.ratePerUnit} / {uLabel}
                </span>
              ) : (
                <span className="rounded-md border border-dashed bg-card px-2.5 py-1 text-xs text-muted-foreground">
                  Sin tarifa oficial en Ajustes
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setCustomRate(baseRate ?? "");
                  setIsPreferential(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-brand/50 bg-card px-2.5 py-1 text-xs font-semibold text-brand-strong shadow-sm transition hover:bg-accent"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {usingClientVip ? "Otra tarifa manual" : "Tarifa preferencial"}
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                <Sparkles className="h-3.5 w-3.5" />
                Tarifa preferencial manual
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPreferential(false);
                  setCustomRate("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                {clientVipRate
                  ? `Volver a tarifa VIP (${sign}${Number(clientVipRate).toFixed(2)}/${uLabel})`
                  : `Usar tarifa oficial${officialRate ? ` (${sign}${Number(officialRate).toFixed(2)}/${uLabel})` : ""}`}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Campo manual cuando se activa la Tarifa Preferencial para este cliente/paquete */}
      {isPreferential ? (
        <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 p-3">
          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <Field
              label={`Tarifa preferencial manual (${sign} por ${uLabel})`}
              hint={
                officialRate
                  ? `Reemplaza la tarifa oficial (${sign}${Number(officialRate).toFixed(2)}/${uLabel}) solo para este paquete.`
                  : "Ingresa la tarifa especial para este paquete."
              }
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-amber-900">
                  {sign}
                </span>
                <Input
                  name="ratePerKg"
                  inputMode="decimal"
                  value={customRate}
                  onChange={(e) => setCustomRate(e.target.value)}
                  placeholder={officialRate ?? "0.00"}
                  required
                  className="border-amber-400 bg-white pl-8 font-mono text-base font-bold"
                />
              </div>
            </Field>
          </div>
        </div>
      ) : (
        <input type="hidden" name="ratePerKg" value="" />
      )}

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
            <strong>{quote.quantity} {quote.unitLabel}</strong> ×{" "}
            <strong>{sign}{quote.ratePerUnit}/{quote.unitLabel}</strong>
            {isAnyPreferential ? (
              <span className="ml-1.5 rounded bg-amber-200/80 px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase text-amber-950">
                {usingClientVip ? "Cliente VIP" : "Preferencial"}
              </span>
            ) : null}
            <span> =</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium text-emerald-800">Total al cliente:</span>
            <span className="font-display text-lg font-extrabold text-emerald-900">
              {quote.formattedTotal}
            </span>
          </div>
        </div>
      ) : oneUnitPreview ? (
        <p className="text-xs text-muted-foreground">
          {rateUnit === "KG"
            ? `Ingresa el peso en kg para calcular automáticamente el total a ${sign}${oneUnitPreview.ratePerUnit}/kg${usingClientVip ? " (tarifa VIP del cliente aplicada)" : isPreferential ? " (tarifa preferencial)" : ""}.`
            : `Ingresa ${rateUnit === "CBM" ? "el CBM" : "los pies cúbicos (ft³)"} o las medidas en cm para calcular automáticamente el total a ${sign}${oneUnitPreview.ratePerUnit}/${uLabel}${usingClientVip ? " (tarifa VIP del cliente aplicada)" : isPreferential ? " (tarifa preferencial)" : ""}.`}
        </p>
      ) : null}
    </div>
  );
}
