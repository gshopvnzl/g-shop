"use client";
import { useState } from "react";
import { Field, Input, Select } from "@/components/ui/input";
import { VE_STATES } from "@/lib/constants";
import { OTHER_CITY, VE_CITIES } from "@/lib/ve-geo";

/**
 * Estado → Ciudad (select dependiente) con salida «Otra ciudad o localidad…» para lo que no esté en la lista.
 * Devuelve a la acción `state` y `city` (un campo oculto compone la ciudad final), así el servidor no cambia.
 * Va dentro de una rejilla: renderiza dos <Field> hermanos.
 */
export function StateCityFields({ defaultState = "", defaultCity = "" }: { defaultState?: string; defaultCity?: string }) {
  const states: string[] = [...VE_STATES];
  if (defaultState && !states.includes(defaultState)) states.unshift(defaultState); // estado antiguo fuera de la lista

  const initialInList = !!defaultCity && (VE_CITIES[defaultState] ?? []).includes(defaultCity);
  const [state, setState] = useState(defaultState);
  const [citySel, setCitySel] = useState<string>(defaultCity ? (initialInList ? defaultCity : OTHER_CITY) : "");
  const [other, setOther] = useState(defaultCity && !initialInList ? defaultCity : "");

  const cities = VE_CITIES[state] ?? [];
  const city = citySel === OTHER_CITY ? other.trim() : citySel;

  return (
    <>
      <Field label="Estado">
        <Select
          name="state"
          required
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setCitySel("");
            setOther("");
          }}
          aria-label="Estado"
        >
          <option value="" disabled>Selecciona tu estado…</option>
          {states.map((s) => <option key={s}>{s}</option>)}
        </Select>
      </Field>

      <Field label="Ciudad o localidad">
        <Select value={citySel} onChange={(e) => setCitySel(e.target.value)} required disabled={!state} aria-label="Ciudad o localidad">
          <option value="" disabled>{state ? "Selecciona tu ciudad…" : "Primero elige el estado"}</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          {state ? <option value={OTHER_CITY}>Otra ciudad o localidad…</option> : null}
        </Select>
        {citySel === OTHER_CITY ? (
          <Input
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="Escribe tu ciudad o localidad"
            required
            maxLength={80}
            autoComplete="address-level2"
            aria-label="Escribe tu ciudad o localidad"
            className="mt-2"
          />
        ) : null}
        <input type="hidden" name="city" value={city} />
      </Field>
    </>
  );
}
