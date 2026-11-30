import Link from "next/link";
import type { PackageStatus } from "@prisma/client";
import { Building2, CheckCircle2, Eye, MapPin, Truck } from "lucide-react";
import { PACKAGE_STATUS_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

const CHIPS: { status: PackageStatus; label: string; icon: typeof Eye; tone: string }[] = [
  { status: "PRE_ALERT", label: "Por recibir", icon: Eye, tone: "text-sky-600" },
  { status: "RECEIVED_AT_WAREHOUSE", label: "En aduana / Origen", icon: Building2, tone: "text-slate-600" },
  { status: "IN_TRANSIT", label: "En tránsito", icon: Truck, tone: "text-amber-600" },
  { status: "READY_FOR_PICKUP", label: "En Venezuela", icon: MapPin, tone: "text-violet-600" },
  { status: "DELIVERED", label: "Entregados", icon: CheckCircle2, tone: "text-emerald-600" },
];

/** Contadores rápidos por estado. Cada uno filtra la lista al pulsarlo. */
export function SummaryChips({ counts, active }: { counts: Record<string, number>; active?: PackageStatus }) {
  return (
    <ul data-tour="c-chips" className="flex flex-wrap gap-2" aria-label="Resumen por estado">
      {CHIPS.map(({ status, label, icon: Icon, tone }) => (
        <li key={status}>
          <Link
            href={active === status ? "/portal" : `/portal?status=${status}`}
            title={PACKAGE_STATUS_LABEL[status]}
            aria-pressed={active === status}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border bg-card/90 px-4 py-2 text-sm shadow-sm transition hover:bg-card",
              active === status && "border-primary ring-2 ring-primary/20",
            )}
          >
            <Icon className={cn("h-4 w-4", tone)} />
            <span>{label}:</span>
            <strong>{counts[status] ?? 0}</strong>
          </Link>
        </li>
      ))}
    </ul>
  );
}
