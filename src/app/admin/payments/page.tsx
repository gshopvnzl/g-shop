import Link from "next/link";
import { CheckCircle2, Clock, FileText, Search, Wallet, X } from "lucide-react";
import type { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionButton } from "@/components/action-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { confirmPayment, rejectPayment } from "@/actions/payments";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { cn, formatDate, formatMoney } from "@/lib/utils";

export const metadata = { title: "Pagos" };

const STATUS: Record<PaymentStatus, { label: string; cls: string }> = {
  CONFIRMED: { label: "Confirmado", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  PENDING: { label: "Por verificar", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  REJECTED: { label: "Rechazado", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

const VALID_STATUSES: PaymentStatus[] = ["PENDING", "CONFIRMED", "REJECTED"];

function parsePaymentStatus(raw?: string): PaymentStatus | undefined {
  return VALID_STATUSES.includes(raw as PaymentStatus) ? (raw as PaymentStatus) : undefined;
}

export default async function PaymentsPage(props: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const sp = await props.searchParams;
  const status = parsePaymentStatus(sp.status);
  const term = sp.q?.trim();
  const page = parsePage(sp.page);

  const parsedNum = term && /^#?\d+$/.test(term) ? Number(term.replace("#", "")) : NaN;
  const orderNum = Number.isInteger(parsedNum) && parsedNum > 0 && parsedNum <= 2_147_483_647 ? parsedNum : null;

  const where: Prisma.PaymentWhereInput = {
    ...(status ? { status } : {}),
    ...(term
      ? {
          OR: [
            { reference: { contains: term, mode: "insensitive" } },
            { order: { client: { name: { contains: term, mode: "insensitive" } } } },
            ...(orderNum !== null ? [{ order: { number: orderNum } }] : []),
          ],
        }
      : {}),
  };

  const [payments, total, pendingCount, confirmedCount, totalAll] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: [{ status: "asc" }, { paidAt: "desc" }],
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { order: { select: { id: true, number: true, currency: true, client: { select: { name: true } } } } },
    }),
    prisma.payment.count({ where }),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.payment.count({ where: { status: "CONFIRMED" } }),
    prisma.payment.count(),
  ]);

  const statusHref = (nextStatus?: PaymentStatus) => {
    const qs = new URLSearchParams();
    if (nextStatus) qs.set("status", nextStatus);
    if (term) qs.set("q", term);
    const s = qs.toString();
    return s ? `/admin/payments?${s}` : "/admin/payments";
  };

  return (
    <>
      <PageHeader
        title="Pagos"
        description={`${total} pago(s)${term ? ` para «${term}»` : " registrados. Los reportados por verificar aparecen primero."}`}
      />

      {/* Resumen rápido */}
      <div data-tour="pay-summary" className="mb-5 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/payments?status=PENDING" className="group block">
          <Card className={cn("transition-all group-hover:-translate-y-0.5 group-hover:shadow-md", pendingCount > 0 && "border-brand/40 bg-accent/25")}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Por verificar</p>
                <p className="font-display text-2xl font-bold">{pendingCount}</p>
              </div>
              <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", pendingCount > 0 ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground")}>
                <Clock className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/payments?status=CONFIRMED" className="group block">
          <Card className="transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Confirmados</p>
                <p className="font-display text-2xl font-bold">{confirmedCount}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/payments" className="group block">
          <Card className="transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total registrados</p>
                <p className="font-display text-2xl font-bold">{totalAll}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Filtros de estado + buscador */}
      <div data-tour="pay-filters" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/90 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={statusHref(undefined)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              !status ? "bg-primary text-primary-foreground" : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            Todos ({totalAll})
          </Link>
          {VALID_STATUSES.map((s) => (
            <Link
              key={s}
              href={statusHref(s)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                status === s ? "bg-primary text-primary-foreground" : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {STATUS[s].label}
            </Link>
          ))}
        </div>

        <form className="flex w-full items-center gap-2 sm:w-auto" role="search">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              defaultValue={term ?? ""}
              placeholder="Cliente, #orden o referencia…"
              aria-label="Buscar pagos"
              className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
            />
          </div>
          <Button type="submit" variant="outline" size="sm" className="h-9 rounded-xl">Buscar</Button>
          {term || status ? (
            <Link href="/admin/payments" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 rounded-xl" })}>
              <X className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </form>
      </div>

      <Card data-tour="pay-table" className="overflow-hidden rounded-2xl border-border/80 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Fecha</th>
                <th className="px-4 py-3.5 font-semibold">Orden</th>
                <th className="px-4 py-3.5 font-semibold">Cliente</th>
                <th className="px-4 py-3.5 font-semibold">Método y referencia</th>
                <th className="px-4 py-3.5 text-right font-semibold">Monto</th>
                <th className="px-4 py-3.5 font-semibold">Estado</th>
                <th className="px-4 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    {term || status ? "No hay pagos con esos filtros." : "Aún no hay pagos registrados."}
                  </td>
                </tr>
              ) : null}
              {payments.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">{formatDate(p.paidAt)}</td>
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/admin/orders/${p.order.id}`}
                      className="inline-flex rounded-full border border-brand/30 bg-accent/50 px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground hover:bg-accent"
                    >
                      #{p.order.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 font-medium">{p.order.client.name}</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {PAYMENT_METHOD_LABEL[p.method]}
                    </span>
                    {p.reference ? (
                      <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">Ref: {p.reference}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-right font-display text-base font-bold tabular-nums">
                    {formatMoney(p.amount.toString(), p.currency)}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge className={STATUS[p.status].cls}>{STATUS[p.status].label}</Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span className="inline-flex items-center gap-2">
                      {p.receiptUrl ? (
                        <a
                          href={p.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver comprobante"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted"
                        >
                          <FileText className="h-3.5 w-3.5" /> Comprobante
                        </a>
                      ) : null}
                      {p.status === "PENDING" ? <ActionButton action={confirmPayment.bind(null, p.id)}>Confirmar</ActionButton> : null}
                      {p.status === "PENDING" ? <ActionButton action={rejectPayment.bind(null, p.id)} variant="ghost" className="text-destructive">Rechazar</ActionButton> : null}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Pagination basePath="/admin/payments" page={page} total={total} params={{ status, q: term }} />
    </>
  );
}
