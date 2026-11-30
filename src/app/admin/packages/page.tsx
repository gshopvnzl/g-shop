import Link from "next/link";
import { BellRing, Boxes, MapPin, PackagePlus, Search, Truck, Warehouse, X } from "lucide-react";
import type { PackageStatus } from "@prisma/client";
import { requireAdminPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { PackageForm } from "@/components/bodega/package-form";
import { PackageTable } from "@/components/bodega/package-table";
import { listPackageRowsPage, parseOrigin, parseShipment, parseStatus } from "@/services/package-list.service";
import { getSettings } from "@/services/settings.service";
import { getActiveOrigins } from "@/services/origins.service";
import { PACKAGE_STATUS_LABEL, SHIPMENT_LABEL } from "@/lib/constants";
import { PACKAGE_STATUSES } from "@/lib/package-flow";
import { cn } from "@/lib/utils";

export const metadata = { title: "Paquetes" };

const QUICK_STATUS: { status: PackageStatus; label: string; icon: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { status: "PRE_ALERT", label: "Por recibir (Pre-alertas)", icon: BellRing, tone: "bg-brand/15 text-brand-strong" },
  { status: "RECEIVED_AT_WAREHOUSE", label: "En bodega origen", icon: Boxes, tone: "bg-primary/10 text-primary" },
  { status: "IN_TRANSIT", label: "En tránsito", icon: Truck, tone: "bg-indigo-100 text-indigo-700" },
  { status: "READY_FOR_PICKUP", label: "En Venezuela", icon: MapPin, tone: "bg-emerald-100 text-emerald-700" },
];

export default async function AdminPackagesPage(props: {
  searchParams: Promise<{ status?: string; type?: string; origin?: string; q?: string; page?: string }>;
}) {
  const admin = await requireAdminPage();
  const sp = await props.searchParams;
  const status = parseStatus(sp.status);
  const shipmentType = parseShipment(sp.type);
  const origin = parseOrigin(sp.origin);
  const page = parsePage(sp.page);
  const hasFilters = !!(status || shipmentType || origin || sp.q?.trim());

  const [{ rows, total }, settings, grouped, origins] = await Promise.all([
    listPackageRowsPage({ status, shipmentType, origin, q: sp.q, page, pageSize: PAGE_SIZE }),
    getSettings(),
    prisma.package.groupBy({ by: ["status"], _count: { _all: true } }),
    getActiveOrigins(),
  ]);

  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;

  return (
    <>
      <PageHeader
        title="Paquetes"
        description={`${total} paquete(s)${hasFilters ? " con los filtros actuales." : " vinculados al Código de Cliente."}`}
        actions={
          <Link href="/bodega" className={buttonVariants({ variant: "outline" })}>
            <Warehouse className="h-4 w-4" /> Ir a recepción
          </Link>
        }
      />

      {/* Resumen clicable por estado */}
      <div data-tour="pkg-summary" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_STATUS.map(({ status: s, label, icon: Icon, tone }) => {
          const active = status === s;
          const n = counts[s] ?? 0;
          return (
            <Link key={s} href={active ? "/admin/packages" : `/admin/packages?status=${s}`} className="group block">
              <Card
                className={cn(
                  "transition-all group-hover:-translate-y-0.5 group-hover:shadow-md",
                  active && "border-brand bg-accent/30 ring-1 ring-brand/40",
                )}
              >
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
                    <p className="font-display text-2xl font-bold">{n}</p>
                  </div>
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone)}>
                    <Icon className="h-5 w-5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Registrar paquete */}
      <Card data-tour="pk-register" className="mb-5 rounded-2xl border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand-strong">
              <PackagePlus className="h-4 w-4" />
            </span>
            Registrar paquete con el Código de Cliente
          </CardTitle>
          <CardDescription>
            Escribe solo el código del cliente: no necesitas buscarlo. Si el cliente ya había hecho la pre-alerta con esa guía, se completa.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <details className="group">
            <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-xl border border-input bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted">
              <PackagePlus className="h-4 w-4 text-brand-strong" /> Abrir formulario de registro
            </summary>
            <div className="mt-4 border-t pt-4">
              <PackageForm byCode defaultOrigin={settings.defaultPackageOrigin} origins={origins} />
            </div>
          </details>
        </CardContent>
      </Card>

      {/* Barra de filtros agrupada */}
      <form
        data-tour="pkg-filters"
        className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border bg-card/90 p-3 shadow-sm"
        role="search"
      >
        <Input
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Código de cliente, guía, tienda, lote o #orden"
          className="h-10 max-w-xs rounded-xl"
          aria-label="Buscar paquetes"
        />
        <Select name="status" defaultValue={status ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[14.5rem]" aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {PACKAGE_STATUSES.map((s) => <option key={s} value={s}>{PACKAGE_STATUS_LABEL[s]}</option>)}
        </Select>
        <Select name="type" defaultValue={shipmentType ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[11.5rem]" aria-label="Filtrar por tipo de envío">
          <option value="">Todos los envíos</option>
          {Object.entries(SHIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select name="origin" defaultValue={origin ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[11.5rem]" aria-label="Filtrar por origen">
          <option value="">Todos los orígenes</option>
          {origins.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </Select>
        <Button type="submit" variant="outline" className="h-10 rounded-xl">
          <Search className="h-4 w-4" /> Filtrar
        </Button>
        {hasFilters ? (
          <Link href="/admin/packages" className={buttonVariants({ variant: "ghost", className: "h-10 rounded-xl" })}>
            <X className="h-4 w-4" /> Limpiar
          </Link>
        ) : null}
      </form>

      <PackageTable rows={rows} role={admin.role} canReassign origins={origins} />
      <Pagination
        basePath="/admin/packages"
        page={page}
        total={total}
        params={{ status: sp.status, type: sp.type, origin: sp.origin, q: sp.q }}
      />
    </>
  );
}
