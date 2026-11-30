"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { respondToQuote } from "@/actions/portal";
import { calculateTotals } from "@/lib/totals";
import { cn, formatMoney } from "@/lib/utils";

type Item = {
  id: string; title: string; detail: string; quantity: number; unitPrice: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "PURCHASED" | "UNAVAILABLE";
  reason: string | null; images: string[];
};
type Props = {
  token: string; items: Item[]; currency: string; deadline: string | null;
  params: { feeType: "PERCENT" | "FIXED"; feeValue: string; shippingCost: string; taxesAmount: string; commissionsAmount: string; discountAmount: string };
};
type Decision = "APPROVED" | "REJECTED" | "PENDING";

export function QuoteReview({ token, items, currency, params, deadline }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [decision, setDecision] = useState<Record<string, Decision>>(
    Object.fromEntries(items.map((i) => [i.id, (i.status === "APPROVED" || i.status === "REJECTED" ? i.status : "PENDING") as Decision])),
  );
  const [reason, setReason] = useState<Record<string, string>>(Object.fromEntries(items.map((i) => [i.id, i.reason ?? ""])));

  const totals = useMemo(
    () => calculateTotals({ items: items.map((i) => ({ quantity: i.quantity, unitPrice: i.unitPrice, status: decision[i.id] })), ...params, paidAmount: 0 }),
    [items, decision, params],
  );

  const decided = Object.values(decision).filter((d) => d !== "PENDING").length;

  function submit() {
    setError(null);
    start(async () => {
      const payload = items
        .filter((i) => decision[i.id] !== "PENDING")
        .map((i) => ({ itemId: i.id, approve: decision[i.id] === "APPROVED", reason: reason[i.id]?.trim() || undefined }));
      const res = await respondToQuote(token, payload);
      if (!res.ok) return setError(res.error);
      setDone(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {deadline ? <p className="text-sm text-muted-foreground">Puedes responder hasta el {deadline}.</p> : null}
      <ul className="space-y-3">
        {items.map((i) => {
          const d = decision[i.id];
          return (
            <li key={i.id} className={cn("rounded-lg border bg-card p-4", d === "REJECTED" && "opacity-70")}>
              <div className="flex gap-3">
                {i.images[0] ? <img src={i.images[0]} alt={i.title} className="h-20 w-20 shrink-0 rounded-md border object-cover" /> : null}
                <div className="min-w-0 flex-1">
                  <p className={cn("font-medium", d === "REJECTED" && "line-through")}>{i.title}</p>
                  {i.detail ? <p className="text-sm text-muted-foreground">{i.detail}</p> : null}
                  <p className="mt-1 text-sm">{i.quantity} × {formatMoney(i.unitPrice, currency)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant={d === "APPROVED" ? "default" : "outline"} aria-pressed={d === "APPROVED"} onClick={() => setDecision((s) => ({ ...s, [i.id]: "APPROVED" }))}>
                  <Check className="h-4 w-4" /> Aprobar
                </Button>
                <Button type="button" size="sm" variant={d === "REJECTED" ? "destructive" : "outline"} aria-pressed={d === "REJECTED"} onClick={() => setDecision((s) => ({ ...s, [i.id]: "REJECTED" }))}>
                  <X className="h-4 w-4" /> Rechazar
                </Button>
                {d === "REJECTED" ? (
                  <Input className="h-8 max-w-xs text-xs" placeholder="Motivo (opcional)" value={reason[i.id] ?? ""} onChange={(e) => setReason((s) => ({ ...s, [i.id]: e.target.value }))} />
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/50 p-4">
        <div>
          <p className="text-sm text-muted-foreground">Total con tus decisiones (sin los rechazados)</p>
          <p className="font-display text-2xl font-semibold">{formatMoney(totals.total.toFixed(2), currency)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button type="button" onClick={submit} disabled={pending || decided === 0}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Enviar mi respuesta
          </Button>
          {decided === 0 ? <span className="text-xs text-muted-foreground">Aprueba o rechaza al menos un producto.</span> : null}
        </div>
      </div>
      {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {done ? <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">¡Gracias! Tu respuesta fue enviada. Tu Personal Shopper la revisará y te confirmará el siguiente paso.</p> : null}
    </div>
  );
}
