import Link from "next/link";
import { ArrowRight, BellRing, Boxes, PackageCheck, Truck } from "lucide-react";
import { ClientSearch } from "@/components/bodega/client-search";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PackageStatusBadge } from "@/components/bodega/package-status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { listPackageRows } from "@/services/package-list.service";

export const metadata = { title: "Bodega · Buscar cliente" };

export default async function WarehouseHome() {
  const [recentReceived, preAlerts, grouped] = await Promise.all([
    prisma.package.findMany({
      where: { status: { not: "PRE_ALERT" } },
      orderBy: { receivedAt: "desc" },
      take: 8,
      select: {
        id: true,
        trackingCode: true,
        store: true,
        packageCount: true,
        origin: true,
        status: true,
        receivedAt: true,
        client: { select: { name: true, profile: { select: { clientCode: true } } } },
      },
    }),
    listPackageRows({ status: "PRE_ALERT", take: 8 }),
    prisma.package.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;
  const preAlertsCount = counts.PRE_ALERT ?? 0;
  const inWarehouseCount = counts.RECEIVED_AT_WAREHOUSE ?? 0;
  const inTransitCount = counts.IN_TRANSIT ?? 0;

  return (
    <div className="space-y-6 pb-20">
      {/* Tarjeta principal de búsqueda y recepción */}
      <Card className="rounded-2xl border-border/80 bg-card/95 shadow-sm">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">Recepción de paquetes</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Escribe el código del cliente (ej. <span className="font-mono">GS-1042</span>) o su cédula para abrir su ficha y registrar el paquete.
              </p>
            </div>
            <Link
              href="/bodega/paquetes"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-input bg-background px-4 text-sm font-semibold hover:bg-muted"
            >
              <Boxes className="h-4 w-4 text-brand-strong" /> Ver todos los paquetes
            </Link>
          </div>
          <ClientSearch />
        </CardContent>
      </Card>

      {/* 3 contadores rápidos */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/bodega/paquetes?status=PRE_ALERT" className="group block">
          <Card className={`transition-all group-hover:-translate-y-0.5 group-hover:shadow-md ${preAlertsCount > 0 ? "border-brand/40 bg-accent/25" : ""}`}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Pre-alertas por recibir</p>
                <p className="font-display text-2xl font-bold">{preAlertsCount}</p>
              </div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${preAlertsCount > 0 ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>
                <BellRing className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/bodega/paquetes?status=RECEIVED_AT_WAREHOUSE" className="group block">
          <Card className="transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">En bodega origen</p>
                <p className="font-display text-2xl font-bold">{inWarehouseCount}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <PackageCheck className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/bodega/paquetes?status=IN_TRANSIT" className="group block">
          <Card className="transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">En tránsito</p>
                <p className="font-display text-2xl font-bold">{inTransitCount}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <Truck className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Dos tarjetas: Pre-alertas por recibir + Últimos recibidos */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-tour="wh-prealerts" className="rounded-2xl border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-brand" /> Pre-alertas por recibir
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                {preAlertsCount}
              </span>
            </CardTitle>
            <Link
              href="/bodega/paquetes?status=PRE_ALERT"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong hover:underline"
            >
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {preAlerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No hay pre-alertas pendientes por recibir.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {preAlerts.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/bodega/paquetes?status=PRE_ALERT&q=${encodeURIComponent(p.trackingCode)}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold">{p.trackingCode}</span>
                          {p.store ? <Badge className="border-brand/30 bg-accent/60 text-accent-foreground">{p.store}</Badge> : null}
                          <Badge className="border-border bg-secondary text-secondary-foreground">{p.packageCount} paq.</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{p.clientCode}</span> · {p.clientName}
                          {p.weightKg ? ` · ${p.weightKg} kg` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OriginBadge origin={p.origin} />
                        <span className="rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-brand-foreground">
                          Recibir →
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card data-tour="wh-recent" className="rounded-2xl border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <PackageCheck className="h-4 w-4 text-primary" /> Últimos paquetes recibidos
            </CardTitle>
            <Link
              href="/bodega/paquetes"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong hover:underline"
            >
              Ver todos <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentReceived.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Todavía no se ha recibido ningún paquete.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {recentReceived.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold">{p.trackingCode}</span>
                        {p.store ? <Badge className="border-brand/30 bg-accent/60 text-accent-foreground">{p.store}</Badge> : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{p.client.profile?.clientCode ?? "—"}</span> · {p.client.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PackageStatusBadge status={p.status} origin={p.origin} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
