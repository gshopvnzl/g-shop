"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, GripVertical, MessageCircle, Package, Reply, Search, X } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { changeOrderStatus } from "@/actions/orders";
import { useKanbanStore, type KanbanOrder } from "@/stores/kanban.store";
import { STATUS_DOT, STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { formatMoney, cn } from "@/lib/utils";

type Notice = { type: "ok" | "error"; text: string; whatsappUrl?: string | null };

/** Suma el total de las órdenes de una columna agrupado por moneda (ej. "$1,410.00"). */
function summarizeColumnTotals(col: KanbanOrder[]): string | null {
  if (col.length === 0) return null;
  const byCurrency = new Map<string, number>();
  for (const o of col) {
    byCurrency.set(o.currency, (byCurrency.get(o.currency) ?? 0) + Number(o.total));
  }
  return [...byCurrency.entries()]
    .map(([currency, amount]) => formatMoney(amount.toFixed(2), currency))
    .join(" · ");
}

export function KanbanBoard({ orders }: { orders: KanbanOrder[] }) {
  const router = useRouter();
  const { orders: list, setOrders, moveOptimistic } = useKanbanStore();
  const [hydrated, setHydrated] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<OrderStatus | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [query, setQuery] = useState("");
  const [hideCancelled, setHideCancelled] = useState(false);
  const [, start] = useTransition();

  useEffect(() => {
    setOrders(orders);
    setHydrated(true);
  }, [orders, setOrders]);

  const rows = hydrated ? list : orders;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (o) =>
        o.clientName.toLowerCase().includes(q) ||
        String(o.number).includes(q.replace("#", "")),
    );
  }, [rows, query]);

  const columns = hideCancelled ? STATUS_ORDER.filter((s) => s !== "CANCELLED") : STATUS_ORDER;

  function move(id: string, to: OrderStatus) {
    const order = rows.find((o) => o.id === id);
    if (!order || order.status === to) return;
    let note: string | undefined;
    if (to === "CANCELLED") {
      const reason = window.prompt("Motivo de la cancelación:");
      if (!reason?.trim()) return;
      note = reason.trim();
    }
    const prev = order.status;
    setNotice(null);
    moveOptimistic(id, to); // optimista: se revierte si el servidor rechaza el cambio
    start(async () => {
      const res = await changeOrderStatus({ orderId: id, toStatus: to, note, expectedVersion: order.version });
      if (!res.ok) {
        moveOptimistic(id, prev);
        setNotice({ type: "error", text: `Orden #${order.number}: ${res.error}` });
        return;
      }
      setNotice({ type: "ok", text: `Orden #${order.number} pasó a ${STATUS_LABEL[to]}.`, whatsappUrl: res.whatsappUrl });
      router.refresh();
    });
  }

  return (
    <div data-tour="kanban" className="space-y-4">
      {/* Barra rápida de búsqueda y visibilidad */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por #orden o cliente…"
            aria-label="Filtrar tablero de órdenes"
            className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-8 text-sm outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/30"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setHideCancelled((v) => !v)}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors",
            hideCancelled
              ? "border-brand/40 bg-accent/60 text-accent-foreground"
              : "border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {hideCancelled ? "Mostrando solo activas" : "Ocultar canceladas"}
        </button>
      </div>

      {notice ? (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={cn(
            "animate-toast-in flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm shadow-sm",
            notice.type === "error"
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-emerald-200 bg-emerald-50 text-emerald-800",
          )}
        >
          <span>{notice.text}</span>
          <span className="flex items-center gap-3">
            {notice.whatsappUrl ? (
              <a href={notice.whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700">
                <MessageCircle className="h-3.5 w-3.5" /> Avisar por WhatsApp
              </a>
            ) : null}
            <button type="button" className="text-xs font-medium underline" onClick={() => setNotice(null)}>Cerrar</button>
          </span>
        </div>
      ) : null}

      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-4 sm:snap-none">
        {columns.map((status) => {
          const col = filtered.filter((o) => o.status === status);
          const colTotal = summarizeColumnTotals(col);
          return (
            <section
              key={status}
              aria-label={`Columna ${STATUS_LABEL[status]}`}
              onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
              onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                setOverCol(null);
                const id = e.dataTransfer.getData("text/plain") || dragId;
                if (id) move(id, status);
                setDragId(null);
              }}
              className={cn(
                "flex w-[84vw] max-w-[18.5rem] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/85 shadow-sm backdrop-blur-sm transition-all sm:w-72",
                overCol === status && "border-brand bg-accent/20 ring-2 ring-brand/40",
              )}
            >
              {/* Franja superior de color del estado */}
              <div className={cn("h-1 w-full", STATUS_DOT[status])} />

              <header className="border-b border-border/60 bg-muted/35 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight text-foreground">
                    <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_DOT[status])} />
                    {STATUS_LABEL[status]}
                  </h3>
                  <span className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-card px-2 py-0.5 text-xs font-bold text-foreground shadow-sm ring-1 ring-border/70">
                    {col.length}
                  </span>
                </div>
                {colTotal ? (
                  <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">{colTotal}</p>
                ) : null}
              </header>

              <div className="flex-1 space-y-2.5 p-2.5">
                {col.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/70 bg-background/50 px-3 py-8 text-center text-xs text-muted-foreground">
                    <Package className="h-4 w-4 opacity-50" />
                    <span>Sin órdenes</span>
                  </div>
                ) : null}

                {col.map((o) => {
                  const hasBalance = Number(o.balanceDue) > 0 && o.status !== "DRAFT" && o.status !== "CANCELLED";
                  const paidFull = Number(o.balanceDue) <= 0 && o.status !== "DRAFT" && o.status !== "CANCELLED";
                  return (
                    <article
                      key={o.id}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", o.id); e.dataTransfer.effectAllowed = "move"; setDragId(o.id); }}
                      onDragEnd={() => setDragId(null)}
                      className={cn(
                        "group cursor-grab rounded-xl border border-border/80 bg-card p-3.5 text-sm shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand/45 hover:shadow-md active:cursor-grabbing",
                        dragId === o.id && "scale-[0.98] opacity-45",
                      )}
                    >
                      <Link href={`/admin/orders/${o.id}`} className="block space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-foreground">
                            <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-muted-foreground" />
                            #{o.number}
                          </span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                            {o.itemsCount} {o.itemsCount === 1 ? "prod." : "prods."}
                          </span>
                        </div>

                        <p className="truncate text-sm font-semibold text-foreground group-hover:text-brand-strong">
                          {o.clientName}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/60 pt-2">
                          <span className="font-display text-base font-bold tabular-nums text-foreground">
                            {formatMoney(o.total, o.currency)}
                          </span>
                          {hasBalance ? (
                            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                              Saldo {formatMoney(o.balanceDue, o.currency)}
                            </span>
                          ) : paidFull ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="h-3 w-3" /> Pagada
                            </span>
                          ) : null}
                        </div>

                        {o.quoteResponded ? (
                          <p className="inline-flex items-center gap-1 rounded-lg bg-accent px-2 py-1 text-[11px] font-semibold text-accent-foreground">
                            <Reply className="h-3 w-3" /> Cotización respondida
                          </p>
                        ) : null}
                      </Link>

                      <select
                        aria-label={`Mover orden ${o.number} a otro estado`}
                        className="select-chevron mt-2.5 h-8 w-full cursor-pointer rounded-lg border border-input/80 bg-muted/50 pl-2.5 pr-8 text-xs font-medium text-foreground/85 transition-colors hover:bg-muted focus:border-brand focus:outline-none"
                        value={o.status}
                        onChange={(e) => move(o.id, e.target.value as OrderStatus)}
                      >
                        {STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
