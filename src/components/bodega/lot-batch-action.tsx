"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PackageStatus } from "@prisma/client";
import { Layers, Loader2 } from "lucide-react";
import { advanceLotStatus } from "@/actions/warehouse";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { PACKAGE_STATUS_LABEL } from "@/lib/constants";

export function LotBatchAction({
  lots,
}: {
  lots: { lotNumber: string; count: number }[];
}) {
  const router = useRouter();
  const [lot, setLot] = useState("");
  const [status, setStatus] = useState<PackageStatus | "">("");
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (lots.length === 0) return null;

  function applyLot() {
    if (!lot || !status) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await advanceLotStatus({ lotNumber: lot, status });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      const skipTxt = res.skipped.length ? ` · ${res.skipped.length} omitido(s)` : "";
      setFeedback({
        ok: true,
        text: `Lote ${res.lotNumber}: ${res.updated} paquete(s) pasaron a «${PACKAGE_STATUS_LABEL[status]}»${skipTxt}.`,
      });
      setStatus("");
      router.refresh();
    });
  }

  return (
    <div data-tour="pkg-lots" className="mb-4 space-y-2 rounded-2xl border border-border/80 bg-card/90 p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-foreground">
          <Layers className="h-4 w-4 text-brand-strong" /> Mover lote completo:
        </span>
        <Select
          value={lot}
          onChange={(e) => setLot(e.target.value)}
          aria-label="Seleccionar lote"
          className="h-9 w-full py-1 text-xs sm:w-auto sm:min-w-[12rem]"
        >
          <option value="">Elige un lote…</option>
          {lots.map((l) => (
            <option key={l.lotNumber} value={l.lotNumber}>
              Lote {l.lotNumber} ({l.count} paq.)
            </option>
          ))}
        </Select>
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value as PackageStatus)}
          aria-label="Nuevo estado del lote"
          className="h-9 w-full py-1 text-xs sm:w-auto sm:min-w-[13rem]"
        >
          <option value="">Cambiar todo el lote a…</option>
          <option value="RECEIVED_AT_WAREHOUSE">{PACKAGE_STATUS_LABEL.RECEIVED_AT_WAREHOUSE}</option>
          <option value="IN_TRANSIT">{PACKAGE_STATUS_LABEL.IN_TRANSIT}</option>
          <option value="READY_FOR_PICKUP">{PACKAGE_STATUS_LABEL.READY_FOR_PICKUP}</option>
          <option value="DELIVERED">{PACKAGE_STATUS_LABEL.DELIVERED}</option>
        </Select>
        <Button type="button" size="sm" disabled={!lot || !status || pending} onClick={applyLot} className="h-9 rounded-lg text-xs">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Aplicar al lote
        </Button>
      </div>
      {feedback ? (
        <p
          role={feedback.ok ? "status" : "alert"}
          className={
            feedback.ok
              ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800"
              : "rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive"
          }
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
