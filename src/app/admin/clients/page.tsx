import Link from "next/link";
import { ArrowRight, Boxes, MapPin, MessageCircle, Search, ShoppingBag, UserPlus, Users, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ClientPasswordButton } from "@/components/clients/client-password-dialog";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { buildWaLink } from "@/lib/whatsapp";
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
            { profile: { nationalId: { contains: term.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "#" } } },
          ],
        }
      : {}),
  };

  const [clients, total, totalAll, withOrders, withActivePackages] = await Promise.all([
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
            packages: { where: { status: { not: "DELIVERED" } } },
          },
        },
        clientOrders: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null } }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null, clientOrders: { some: {} } } }),
    prisma.user.count({ where: { role: "CLIENT", deletedAt: null, packages: { some: { status: { not: "DELIVERED" } } } } }),
  ]);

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
              <p className="text-xs font-medium text-muted-foreground">Con órdenes</p>
              <p className="font-display text-2xl font-bold">{withOrders}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <ShoppingBag className="h-5 w-5" />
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
      </div>

      {/* Buscador */}
      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative w-full max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={term ?? ""}
            placeholder="Buscar por nombre, código (GS-1006), cédula, correo o teléfono…"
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
                <th className="px-4 py-3.5 font-semibold">Cédula</th>
                <th className="px-4 py-3.5 font-semibold">Contacto</th>
                <th className="px-4 py-3.5 font-semibold">Ubicación</th>
                <th className="px-4 py-3.5 font-semibold">Actividad</th>
                <th className="px-4 py-3.5 font-semibold">Última orden</th>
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
                          {c.email ? (
                            <span className="block truncate text-xs text-muted-foreground">{c.email}</span>
                          ) : null}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-md border border-border bg-secondary/80 px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                        {c.profile?.clientCode ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                      {c.profile?.nationalId ?? "—"}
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
                            c._count.clientOrders > 0
                              ? "inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                              : "inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                          }
                        >
                          {c._count.clientOrders} {c._count.clientOrders === 1 ? "orden" : "órdenes"}
                        </span>
                        {c._count.packages > 0 ? (
                          <span className="inline-flex items-center rounded-full bg-accent/70 px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                            {c._count.packages} paq.
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {formatDate(c.clientOrders[0]?.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <ClientPasswordButton
                          clientId={c.id}
                          clientName={c.name}
                          clientCode={c.profile?.clientCode}
                          email={c.email}
                        />
                        <Link
                          href={`/admin/clients/${c.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition-colors hover:bg-accent/50"
                        >
                          Ver ficha <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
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
