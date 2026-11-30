import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/input";
import { DEFAULT_ORIGINS, PACKAGE_STATUS_LABEL, SHIPMENT_LABEL, type OriginOption } from "@/lib/constants";
import { PACKAGE_STATUSES } from "@/lib/package-flow";

type Values = { status?: string; type?: string; origin?: string; l?: string; w?: string; h?: string; weight?: string; q?: string };

/** «Consulta tu paquete aquí»: formulario GET (los filtros quedan en la URL y se pueden compartir). Rejilla fluida: nada tiene ancho fijo. */
export function PackageFilters({
  values,
  hasFilters,
  origins = DEFAULT_ORIGINS,
}: {
  values: Values;
  hasFilters: boolean;
  origins?: OriginOption[];
}) {
  return (
    <section data-tour="c-filters" className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="filters-title">
      <h2 id="filters-title" className="flex w-fit items-center gap-2 border-b-2 border-brand pb-2 font-display text-lg font-bold uppercase tracking-wide">
        <Search className="h-5 w-5 text-brand" /> Consulta tu paquete aquí
      </h2>
      <form action="/portal" method="get" className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <Field label="Estado" className="lg:col-span-3">
            <Select name="status" defaultValue={values.status ?? ""}>
              <option value="">Todos</option>
              {PACKAGE_STATUSES.map((s) => <option key={s} value={s}>{PACKAGE_STATUS_LABEL[s]}</option>)}
            </Select>
          </Field>
          <Field label="Origen" className="lg:col-span-2">
            <Select name="origin" defaultValue={values.origin ?? ""}>
              <option value="">Todos</option>
              {origins.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="Tipo de envío" className="lg:col-span-2">
            <Select name="type" defaultValue={values.type ?? ""}>
              <option value="">Todos</option>
              {Object.entries(SHIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <fieldset className="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-3">
            <legend className="mb-1.5 text-sm font-medium leading-snug">Medidas mínimas (cm)</legend>
            <div className="grid grid-cols-3 gap-2">
              <Input name="l" inputMode="decimal" placeholder="Largo" defaultValue={values.l} className="px-2.5 text-center" aria-label="Largo mínimo en centímetros" />
              <Input name="w" inputMode="decimal" placeholder="Ancho" defaultValue={values.w} className="px-2.5 text-center" aria-label="Ancho mínimo en centímetros" />
              <Input name="h" inputMode="decimal" placeholder="Alto" defaultValue={values.h} className="px-2.5 text-center" aria-label="Alto mínimo en centímetros" />
            </div>
          </fieldset>
          <Field label="Peso total (kg)" className="sm:col-span-2 lg:col-span-2" hint="Ej: 10-50, o solo 10 para «desde 10 kg».">
            <Input name="weight" placeholder="Ej: 10-50" defaultValue={values.weight} inputMode="text" />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Buscar">
            <Input name="q" defaultValue={values.q} placeholder="Tracking, nº de lote o nombre" aria-label="Buscar por tracking, lote o nombre" />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-primary/90">
              <Filter className="h-4 w-4" /> Aplicar filtros
            </button>
            {hasFilters ? <Link href="/portal" className="text-sm text-muted-foreground underline">Limpiar</Link> : null}
          </div>
        </div>
      </form>
    </section>
  );
}
