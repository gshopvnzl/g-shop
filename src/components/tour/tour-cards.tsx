"use client";
import { CheckCircle2, Clock, PlayCircle } from "lucide-react";
import { useTour } from "@/components/tour/tour-provider";
import type { TourArea } from "@/lib/tours";

/** Tarjetas del Centro de ayuda: una por tutorial, con botón para iniciarlo. */
export function TourCards({ areas }: { areas: TourArea[] }) {
  const { tours, seen, start } = useTour();
  const list = tours.filter((t) => areas.includes(t.area));
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {list.map((t) => {
        const canStart = !!t.startPath;
        const done = seen.has(t.id);
        return (
          <li key={t.id} className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {t.minutes} min · {t.steps.length} pasos</span>
                {done ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Visto</span> : null}
              </div>
              <h3 className="font-display text-lg font-bold leading-snug">{t.title}</h3>
              <p className="text-sm text-muted-foreground">{t.description}</p>
              {!canStart && t.hint ? <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">{t.hint}</p> : null}
            </div>
            <button
              type="button"
              disabled={!canStart}
              onClick={() => start(t.id)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PlayCircle className="h-4 w-4" /> {done ? "Ver de nuevo" : "Iniciar tutorial"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
