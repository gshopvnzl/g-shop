import Link from "next/link";
import Decimal from "decimal.js";
import { ArrowRight, Boxes, CheckCircle2, MapPin, MessageCircle, Search, UserPlus, Users, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { formatMultiCurrencyTotal, resolvePackageQuote } from "@/lib/package-pricing";
import { buildWaLink } from "@/lib/whatsapp";
import { getAllOrigins } from "@/services/origins.service";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Clientes" };

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "C";
}

export default async function ClientsPage(props: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q, page: rawPage } = await props.searchParams;
  const term = q?.trim();
  const page = parsePage(rawPage);
  const numMatch = term?.match(/(?:^|[\s-])(\d{3,6})$/);
  const clientNumTerm = numMatch ? Number(numMatch[1]) : null;

  const where = {
    role: "CLIENT" as const,
    deletedAt: null,
    ...(term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" as const } },
            { email: { contains: term, mode: "insensitive" as const } },
            { phone: { contains: term } },
            { profile: { clientCode: { contains: term, mode: "insensitive" as const } } },
            ...(clientNumTerm !== null ? [{ profile: { clientNumber: clientNumTerm } }] : []),
            { profile: { nationalId: { contains: term.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "#" } } },
          ],
        }
      : {}),
  };

  const [clients, total, totalAll, withActivePackages, withDeliveredPackages, allOrigins] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { name: "asc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        profile: { select: { city: true, country: true, clientCode: true, nationalId: true, whatsapp: true } },
        _count: {
          select: {
            clientOrders: true,
            packages: true,
          },
        },
        packages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null } }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null, packages: { some: { status: { not: "DELIVERED" } } } } }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null, packages: { some: { status: "DELIVERED" } } } }),
    getAllOrigins(),
  ]);

  // Resumen logístico rápido (activos, entregados, monto activo y monto histórico) para los clientes de esta página
  const clientIds = clients.map((c) => c.id);
  type MiniPkg = {
    clientId: string;
    status: string;
    origin: string;
    weightKg: { toString(): string } | null;
    volumeAmount?: { toString(): string } | null;
    lengthCm: { toString(): string } | null;
    widthCm: { toString(): string } | null;
    heightCm: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    quotedUsd?: { toString(): string } | null;
  };

  let pagePackages: MiniPkg[] = [];
  if (clientIds.length > 0) {
    try {
      pagePackages = await prisma.package.findMany({
        where: { clientId: { in: clientIds } },
        select: {
          clientId: true,
          status: true,
          origin: true,
          weightKg: true,
          volumeAmount: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
          rateUnit: true,
          rateCurrency: true,
          ratePerKg: true,
          rateExchangeToUsd: true,
          quotedUsd: true,
        },
      });
    } catch {
      pagePackages = await prisma.package.findMany({
        where: { clientId: { in: clientIds } },
        select: {
          clientId: true,
          status: true,
          origin: true,
          weightKg: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
        },
      });
    }
  }

  const summaryByClient = new Map<
    string,
    { activeCount: number; deliveredCount: number; activeUsd: Decimal; activeEur: Decimal; deliveredUsd: Decimal; deliveredEur: Decimal }
  >();

  for (const p of pagePackages) {
    const cur = summaryByClient.get(p.clientId) ?? {
      activeCount: 0,
      deliveredCount: 0,
      activeUsd: new Decimal(0),
      activeEur: new Decimal(0),
      deliveredUsd: new Decimal(0),
      deliveredEur: new Decimal(0),
    };
    const quote = resolvePackageQuote(
      {
        origin: p.origin,
        weightKg: p.weightKg?.toString(),
        volumeAmount: p.volumeAmount?.toString(),
        lengthCm: p.lengthCm?.toString(),
        widthCm: p.widthCm?.toString(),
        heightCm: p.heightCm?.toString(),
        rateUnit: p.rateUnit,
        rateCurrency: p.rateCurrency,
        ratePerKg: p.ratePerKg?.toString(),
        rateExchangeToUsd: p.rateExchangeToUsd?.toString(),
      },
      allOrigins,
    );
    const amount = quote ? new Decimal(quote.sourceTotal) : p.quotedUsd ? new Decimal(p.quotedUsd.toString()) : null;
    const isEur = quote ? quote.rateCurrency === "EUR" : p.origin.toUpperCase() === "COLOMBIA";
    if (p.status === "DELIVERED") {
      cur.deliveredCount++;
      if (amount) {
        if (isEur) cur.deliveredEur = cur.deliveredEur.plus(amount);
        else cur.deliveredUsd = cur.deliveredUsd.plus(amount);
      }
    } else {
      cur.activeCount++;
      if (amount) {
        if (isEur) cur.activeEur = cur.activeEur.plus(amount);
        else cur.activeUsd = cur.activeUsd.plus(amount);
      }
    }
    summaryByClient.set(p.clientId, cur);
  }

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${total} cliente(s)${term ? ` para «${term}»` : " registrados en tu directorio."}`}
        actions={
          <Link href="/admin/clients/new" className={buttonVariants()}>
            <UserPlus className="h-4 w-4" /> Nuevo cliente
          </Link>
        }
      />

      {/* Resumen rápido */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total clientes</p>
              <p className="font-display text-2xl font-bold">{totalAll}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card className="transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Con paquetes activos</p>
              <p className="font-display text-2xl font-bold">{withActivePackages}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand-strong">
              <Boxes className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card className="transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Con envíos entregados</p>
              <p className="font-display text-2xl font-bold">{withDeliveredPackages}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Buscador */}
      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative w-full max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={term ?? ""}
            placeholder="Buscar por nombre, código (GS-1003 / GS-CO-1003), cédula, correo o teléfono…"
            aria-label="Buscar clientes"
            className="h-11 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11 rounded-xl">
          <Search className="h-4 w-4" /> Buscar
        </Button>
        {term ? (
          <Link href="/admin/clients" className={buttonVariants({ variant: "ghost", className: "h-11 rounded-xl" })}>
            <X className="h-4 w-4" /> Limpiar
          </Link>
        ) : null}
      </form>

      <Card className="overflow-hidden rounded-2xl border-border/80 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Cliente</th>
                <th className="px-4 py-3.5 font-semibold">Código</th>
                <th className="px-4 py-3.5 font-semibold">Contacto</th>
                <th className="px-4 py-3.5 font-semibold">Ubicación</th>
                <th className="px-4 py-3.5 font-semibold">Paquetes logísticos</th>
                <th className="px-4 py-3.5 font-semibold">Monto logístico</th>
                <th className="px-4 py-3.5 font-semibold">Último envío</th>
                <th className="px-4 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                    {term
                      ? `No se encontraron clientes para «${term}».`
                      : "No hay clientes todavía. Registra el primero con «Nuevo cliente»."}
                  </td>
                </tr>
              ) : null}
              {clients.map((c) => {
                const phone = c.profile?.whatsapp ?? c.phone;
                const waUrl = phone ? buildWaLink(phone, `Hola ${c.name.split(" ")[0]}, te escribimos de tu agente de compras.`) : null;
                const location = [c.profile?.city, c.profile?.country].filter(Boolean).join(", ");
                const sum = summaryByClient.get(c.id);
                const activeCount = sum?.activeCount ?? 0;
                const deliveredCount = sum?.deliveredCount ?? 0;
                const hasActiveAmt = Boolean(sum && (sum.activeUsd.gt(0) || sum.activeEur.gt(0)));
                const hasDeliveredAmt = Boolean(sum && (sum.deliveredUsd.gt(0) || sum.deliveredEur.gt(0)));
                const activeFormatted = sum ? formatMultiCurrencyTotal(sum.activeUsd, sum.activeEur) : "$0.00";
                const deliveredFormatted = sum ? formatMultiCurrencyTotal(sum.deliveredUsd, sum.deliveredEur) : "$0.00";

                return (
                  <tr key={c.id} className="group transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3.5">
                      <Link href={`/admin/clients/${c.id}`} className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/70 font-display text-xs font-bold text-accent-foreground ring-1 ring-brand/20">
                          {initials(c.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-foreground group-hover:text-brand-strong">
                            {c.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {c.profile?.nationalId ? `${c.profile.nationalId}` : ""}
                            {c.profile?.nationalId && c.email ? " · " : ""}
                            {c.email ?? ""}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex whitespace-nowrap rounded-md border border-border bg-secondary/80 px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                        {c.profile?.clientCode ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {phone ? (
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-foreground/90">{phone}</span>
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Escribir por WhatsApp"
                              aria-label={`Escribir por WhatsApp a ${c.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-600 hover:text-white"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {location ? (
                        <span className="inline-flex items-center gap-1.5 text-foreground/85">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          {location}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            activeCount > 0
                              ? "inline-flex items-center rounded-full bg-brand/20 px-2.5 py-0.5 text-xs font-bold text-foreground"
                              : "inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                          }
                        >
                          {activeCount} {activeCount === 1 ? "activo" : "activos"}
                        </span>
                        {deliveredCount > 0 ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            {deliveredCount} entreg.
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {hasActiveAmt || hasDeliveredAmt ? (
                        <div>
                          {hasActiveAmt ? (
                            <span className="block font-mono text-xs font-bold text-emerald-800">
                              Actual: {activeFormatted}
                            </span>
                          ) : null}
                          {hasDeliveredAmt ? (
                            <span className="block font-mono text-[11px] text-muted-foreground">
                              Hist: {deliveredFormatted}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(c.packages[0]?.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/clients/${c.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition-colors hover:bg-accent/50"
                      >
                        Ver ficha <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Pagination basePath="/admin/clients" page={page} total={total} params={{ q: term }} />
    </>
  );
}
