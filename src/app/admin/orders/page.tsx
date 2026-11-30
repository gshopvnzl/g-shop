import Link from "next/link";
import { ArrowRight, CheckCircle2, LayoutGrid, List, Plus, Reply, Search, X } from "lucide-react";
import type { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { KanbanBoard } from "@/components/orders/kanban-board";
import { StatusBadge } from "@/components/orders/status-badge";
import type { KanbanOrder } from "@/stores/kanban.store";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { cn, formatDate, formatMoney } from "@/lib/utils";

export const metadata = { title: "Órdenes" };

function parseOrderStatus(raw?: string): OrderStatus | undefined {
  return STATUS_ORDER.includes(raw as OrderStatus) ? (raw as OrderStatus) : undefined;
}

export default async function OrdersPage(props: {
  searchParams: Promise<{ view?: string; status?: string; q?: string; page?: string }>;
}) {
  const sp = await props.searchParams;
  const list = sp.view === "list";
  const status = list ? parseOrderStatus(sp.status) : undefined;
  const term = list ? sp.q?.trim() : undefined;
  const page = parsePage(sp.page);

  const parsedNum = term && /^#?\d+$/.test(term) ? Number(term.replace("#", "")) : NaN;
  const orderNum = Number.isInteger(parsedNum) && parsedNum > 0 && parsedNum <= 2_147_483_647 ? parsedNum : null;

  const where: Prisma.OrderWhereInput = list
    ? {
        ...(status ? { status } : {}),
        ...(term
          ? {
              OR: [
                { client: { name: { contains: term, mode: "insensitive" } } },
                { client: { profile: { clientCode: { contains: term, mode: "insensitive" } } } },
                ...(orderNum !== null ? [{ number: orderNum }] : []),
              ],
            }
          : {}),
      }
    : {};

  const [orders, total, grouped] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: list ? PAGE_SIZE : 200,
      skip: list ? (page - 1) * PAGE_SIZE : undefined,
      select: {
        id: true, number: true, status: true, version: true, currency: true, total: true, balanceDue: true,
        quoteRespondedAt: true, createdAt: true,
        client: { select: { name: true, profile: { select: { clientCode: true } } } },
        _count: { select: { items: true } },
      },
    }),
    list ? prisma.order.count({ where }) : Promise.resolve(0),
    list ? prisma.order.groupBy({ by: ["status"], _count: { _all: true } }) : Promise.resolve([]),
  ]);

  const counts: Record<string, number> = {};
  let totalAll = 0;
  for (const g of grouped) {
    counts[g.status] = g._count._all;
    totalAll += g._count._all;
  }

  const kanban: KanbanOrder[] = orders.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    version: o.version,
    clientName: o.client.name,
    currency: o.currency,
    total: o.total.toString(),
    balanceDue: o.balanceDue.toString(),
    itemsCount: o._count.items,
    quoteResponded: o.status === "QUOTED" && !!o.quoteRespondedAt,
  }));

  const tab = (active: boolean) => cn(buttonVariants({ variant: active ? "default" : "outline", size: "sm" }));

  const listHref = (nextStatus?: OrderStatus) => {
    const qs = new URLSearchParams({ view: "list" });
    if (nextStatus) qs.set("status", nextStatus);
    if (term) qs.set("q", term);
    return `/admin/orders?${qs.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Órdenes"
        description={
          list
            ? `${total} orden(es)${term ? ` para «${term}»` : status ? ` en estado «${STATUS_LABEL[status]}»` : " registradas."}`
            : "Arrastra las tarjetas entre columnas para cambiar el estado."
        }
        actions={
          <>
            <Link href="/admin/orders" className={tab(!list)}><LayoutGrid className="h-4 w-4" /> Tablero</Link>
            <Link href="/admin/orders?view=list" className={tab(list)}><List className="h-4 w-4" /> Lista</Link>
            <Link href="/admin/orders/new" className={buttonVariants()}><Plus className="h-4 w-4" /> Nueva orden</Link>
          </>
        }
      />

      {list ? (
        <>
          {/* Filtros de estado + buscador */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/90 p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={listHref(undefined)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  !status ? "bg-primary text-primary-foreground" : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                Todas ({totalAll})
              </Link>
              {STATUS_ORDER.map((s) => (
                <Link
                  key={s}
                  href={listHref(s)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    status === s ? "bg-primary text-primary-foreground" : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {STATUS_LABEL[s]} ({counts[s] ?? 0})
                </Link>
              ))}
            </div>

            <form className="flex w-full items-center gap-2 sm:w-auto" role="search">
              <input type="hidden" name="view" value="list" />
              {status ? <input type="hidden" name="status" value={status} /> : null}
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  name="q"
                  defaultValue={term ?? ""}
                  placeholder="Buscar #orden, cliente o código…"
                  aria-label="Buscar órdenes"
                  className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                />
              </div>
              <Button type="submit" variant="outline" size="sm" className="h-9 rounded-xl">Buscar</Button>
              {term || status ? (
                <Link href="/admin/orders?view=list" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 rounded-xl" })}>
                  <X className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </form>
          </div>

          <Card className="overflow-hidden rounded-2xl border-border/80 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3.5 font-semibold">Orden</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-semibold">Cliente</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-semibold">Estado</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right font-semibold">Total</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right font-semibold">Saldo</th>
                    <th className="whitespace-nowrap px-4 py-3.5 font-semibold">Creada</th>
                    <th className="px-4 py-3.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                        {term || status
                          ? "No hay órdenes con esos filtros."
                          : "Todavía no hay órdenes. Crea la primera con «Nueva orden»."}
                      </td>
                    </tr>
                  ) : null}
                  {orders.map((o) => {
                    const bal = Number(o.balanceDue);
                    const hasBalance = bal > 0 && o.status !== "DRAFT" && o.status !== "CANCELLED";
                    const paidFull = bal <= 0 && o.status !== "DRAFT" && o.status !== "CANCELLED";
                    const responded = o.status === "QUOTED" && !!o.quoteRespondedAt;
                    return (
                      <tr key={o.id} className="group transition-colors hover:bg-muted/40">
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              className="inline-flex rounded-full border border-brand/30 bg-accent/50 px-2.5 py-0.5 font-mono text-xs font-bold text-foreground hover:bg-accent"
                              href={`/admin/orders/${o.id}`}
                            >
                              #{o.number}
                            </Link>
                            {responded ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                                <Reply className="h-3 w-3" /> Respondida
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-foreground">{o.client.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {o.client.profile?.clientCode ? <span className="font-mono">{o.client.profile.clientCode} · </span> : null}
                            {o._count.items} {o._count.items === 1 ? "producto" : "productos"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge status={o.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-display text-base font-bold tabular-nums">
                          {formatMoney(o.total.toString(), o.currency)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          {hasBalance ? (
                            <span className="inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-800 ring-1 ring-amber-200">
                              {formatMoney(o.balanceDue.toString(), o.currency)}
                            </span>
                          ) : paidFull ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="h-3 w-3" /> Pagada
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                          {formatDate(o.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <Link
                            href={`/admin/orders/${o.id}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition-colors hover:bg-accent/50"
                          >
                            Abrir <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <Pagination basePath="/admin/orders" page={page} total={total} params={{ view: "list", status, q: term }} />
        </>
      ) : (
        <KanbanBoard orders={kanban} />
      )}
    </>
  );
}
