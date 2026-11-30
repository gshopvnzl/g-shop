import type { OrderStatus } from "@prisma/client";
import { Check } from "lucide-react";
import { STATUS_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Stepper visual compartido por el panel admin y el portal del cliente. */
export function StatusStepper({ status, steps, dates }: { status: OrderStatus; steps: OrderStatus[]; dates?: Partial<Record<OrderStatus, string>> }) {
  if (status === "CANCELLED") {
    return <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">Esta orden fue cancelada.</p>;
  }
  const current = steps.indexOf(status);
  return (
    <ol className="flex w-full items-start" aria-label="Progreso de la orden">
      {steps.map((s, i) => {
        const done = i < current || status === "DELIVERED";
        const active = i === current && status !== "DELIVERED";
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? "step" : undefined}>
            {i > 0 ? (
              <span className={cn("absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2", i <= current || status === "DELIVERED" ? "bg-primary" : "bg-border")} aria-hidden />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold",
                done ? "border-primary bg-primary text-primary-foreground" : active ? "border-primary bg-card text-primary ring-4 ring-primary/15" : "border-border bg-card text-muted-foreground",
              )}
            >
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn("mt-2 text-xs sm:text-sm", active ? "font-semibold" : done ? "text-foreground" : "text-muted-foreground")}>{STATUS_LABEL[s]}</span>
            {dates?.[s] ? <span className="text-[11px] text-muted-foreground">{dates[s]}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
