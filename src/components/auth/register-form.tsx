"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { StateCityFields } from "@/components/auth/state-city-fields";
import { registerClient } from "@/actions/register";
import { CLIENT_REGION_COUNTRIES } from "@/lib/client-code";

function SectionStep({ step, title }: { step: number; title: string }) {
  return (
    <legend className="mb-3 flex items-center gap-2 font-display text-base font-semibold">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
        {step}
      </span>
      {title}
    </legend>
  );
}

export function RegisterForm({
  countryOptions,
}: {
  countryOptions?: { country: string; prefix: string }[];
}) {
  const options =
    countryOptions && countryOptions.length > 0
      ? countryOptions
      : CLIENT_REGION_COUNTRIES.map((r) => ({ country: r.country, prefix: r.code === "VE" ? "GS" : `GS-${r.code}` }));
  const [country, setCountry] = useState<string>(options[0]?.country ?? "Venezuela");
  const isVenezuela = country === "Venezuela";

  return (
    <ActionForm action={registerClient} submitLabel="Crear mi cuenta" buttonClassName="h-12 w-full rounded-xl text-base font-bold">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <SectionStep step={1} title="Tus datos" />
        <Field label="Nombre"><Input name="firstName" autoComplete="given-name" placeholder="Ej: María" required /></Field>
        <Field label="Apellido"><Input name="lastName" autoComplete="family-name" placeholder="Ej: Pérez" required /></Field>
        <Field label="Cédula de identidad" hint="Ej: V-12345678"><Input name="nationalId" placeholder="V-12345678" required /></Field>
        <Field label="Teléfono" hint="Con código de área. Ej: 04121234567"><Input name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="04121234567" required /></Field>
        <Field label="Correo electrónico" className="sm:col-span-2"><Input name="email" type="email" autoComplete="email" placeholder="tu@correo.com" required /></Field>
      </fieldset>

      <fieldset className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <SectionStep step={2} title="Dirección de residencia" />
        <Field
          label="País / Región"
          className="sm:col-span-2"
          hint="Define el prefijo de tu Código de Cliente según el país configurado."
        >
          <Select name="country" value={country} onChange={(e) => setCountry(e.target.value)} required>
            {options.map((r) => (
              <option key={r.country} value={r.country}>
                {r.country} ({r.prefix})
              </option>
            ))}
          </Select>
        </Field>
        {isVenezuela ? (
          <StateCityFields />
        ) : (
          <>
            <Field label="Estado / Provincia">
              <Input name="state" placeholder="Ej: Antioquia, Florida, Guangdong…" required maxLength={80} />
            </Field>
            <Field label="Ciudad">
              <Input name="city" placeholder="Ej: Bogotá, Miami, Guangzhou…" required maxLength={80} />
            </Field>
          </>
        )}
        <Field label="Dirección exacta" className="sm:col-span-2" hint="Calle, edificio o casa, y un punto de referencia.">
          <Input name="address" autoComplete="street-address" placeholder="Av. Principal, Edif. Sol, Apto 4B" required minLength={8} />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <SectionStep step={3} title="Tu acceso" />
        <Field label="Contraseña" hint="Mínimo 8 caracteres.">
          <PasswordInput name="password" autoComplete="new-password" placeholder="••••••••" required minLength={8} />
        </Field>
        <Field label="Repite la contraseña">
          <PasswordInput name="confirmPassword" autoComplete="new-password" placeholder="••••••••" required minLength={8} />
        </Field>
      </fieldset>
    </ActionForm>
  );
}
