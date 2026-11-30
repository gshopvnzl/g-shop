"use client";
import { useState } from "react";
import Link from "next/link";
import type { PackageStatus } from "@prisma/client";
import type { PackageOrigin } from "@/lib/constants";
import { ArrowRight, Bell, X } from "lucide-react";
import { getPackageStatusLabel } from "@/lib/package-labels";
import { formatDate } from "@/lib/utils";

export type RecentUpdateItem = {
  id: string;
  packageId: string;
  trackingCode: string;
  origin: PackageOrigin;
  toStatus: PackageStatus;
  createdAt: Date;
};

/** Banner in-app con los movimientos recientes (últimos 7 días) de los paquetes del cliente. */
export function RecentUpdates({ items }: { items: RecentUpdateItem[] }) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || items.length === 0) return null;

  return (
    <section
      aria-label="Actualizaciones recientes de tus paquetes"
      className="rounded-2xl border border-brand/30 bg-accent/50 p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
              Actualizaciones recientes ({items.length})
            </h2>
            <p className="text-xs text-muted-foreground">Últimos cambios en el estado de tus envíos en los últimos 7 días.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Ocultar actualizaciones recientes"
          className="rounded-md p-1 text-muted-foreground hover:bg-background/60 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ul className="mt-3 divide-y divide-border/60 rounded-xl border bg-card/90">
        {items.map((u) => (
          <li key={u.id}>
            <Link
              href={`/portal/paquetes/${u.packageId}`}
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm hover:bg-muted/50"
            >
              <span className="min-w-0">
                Tu paquete <span className="font-mono text-xs font-semibold">{u.trackingCode}</span> pasó a{" "}
                <strong className="text-foreground">{getPackageStatusLabel(u.toStatus, u.origin)}</strong>
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                {formatDate(u.createdAt, true)} <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
