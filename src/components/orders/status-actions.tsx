"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { changeOrderStatus } from "@/actions/orders";
import { STATUS_LABEL } from "@/lib/constants";

type Props = { orderId: string; version: number; allowed: OrderStatus[]; currentStatus: OrderStatus };

export function StatusActions({ orderId, version, allowed, currentStatus }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [force, setForce] = useState(false);
  const [wa, setWa] = useState<string | null>(null);

  if (allowed.length === 0) return <p className="text-sm text-muted-foreground">Esta orden no admite más cambios de estado.</p>;

  function go(to: OrderStatus) {
    setError(null);
    setWa(null);
    if (to === "CANCELLED" && !note.trim()) {
      setError("Escribe el motivo de la cancelación en el cuadro de abajo.");
      return;
    }
    start(async () => {
      const res = await changeOrderStatus({ orderId, toStatus: to, note: note.trim() || undefined, expectedVersion: version, force });
      if (!res.ok) return setError(res.error);
      setNote("");
      setForce(false);
      setWa(res.whatsappUrl);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {allowed.map((to) => (
          <Button
            key={to}
            type="button"
            disabled={pending}
            variant={to === "CANCELLED" ? "outline" : to === "DRAFT" ? "secondary" : "default"}
            className={to === "CANCELLED" ? "border-destructive/40 text-destructive hover:bg-destructive/5" : undefined}
            onClick={() => go(to)}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {to === "DRAFT" && currentStatus === "QUOTED" ? "Volver a borrador (revisar)" : to === "DRAFT" ? "Reabrir como borrador" : `Pasar a ${STATUS_LABEL[to]}`}
          </Button>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Nota y opciones avanzadas</summary>
        <div className="mt-2 space-y-2">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota del cambio (obligatoria al cancelar)" />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
            Forzar aunque no se cumpla el anticipo / haya saldo pendiente (queda registrado en la auditoría)
          </label>
        </div>
      </details>
      {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {wa ? (
        <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700">
          <MessageCircle className="h-4 w-4" /> Avisar al cliente por WhatsApp
        </a>
      ) : null}
    </div>
  );
}
