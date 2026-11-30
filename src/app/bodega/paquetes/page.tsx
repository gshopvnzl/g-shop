import Link from "next/link";
import { Search } from "lucide-react";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { PackageTable } from "@/components/bodega/package-table";
import { listPackageRowsPage, parseOrigin, parseShipment, parseStatus } from "@/services/package-list.service";
import { getActiveOrigins } from "@/services/origins.service";
import { PACKAGE_STATUS_LABEL, SHIPMENT_LABEL } from "@/lib/constants";
import { PACKAGE_STATUSES } from "@/lib/package-flow";

export const metadata = { title: "Bodega · Paquetes" };

export default async function WarehousePackagesPage(props: { searchParams: Promise<{ status?: string; type?: string; origin?: string; q?: string; page?: string }> }) {
  const user = await requireRolePage(WAREHOUSE_ROLES);
  const sp = await props.searchParams;
  const status = parseStatus(sp.status);
  const shipmentType = parseShipment(sp.type);
  const origin = parseOrigin(sp.origin);
  const page = parsePage(sp.page);
  const [{ rows, total }, origins] = await Promise.all([
    listPackageRowsPage({ status, shipmentType, origin, q: sp.q, page, pageSize: PAGE_SIZE }),
    getActiveOrigins(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Paquetes</h1>
        <p className="text-sm text-muted-foreground">Selecciona varios para cambiarles el estado de una sola vez.</p>
      </div>
      <form data-tour="pkg-filters" className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card/90 p-3 shadow-sm" role="search">
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Guía, tienda, lote, código o nombre" className="h-10 max-w-xs rounded-xl" aria-label="Buscar paquetes" />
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
        <Button type="submit" variant="outline" className="h-10 rounded-xl"><Search className="h-4 w-4" /> Filtrar</Button>
        <Link href="/bodega/paquetes" className={buttonVariants({ variant: "ghost", className: "h-10 rounded-xl" })}>Limpiar</Link>
      </form>
      <PackageTable rows={rows} role={user.role} origins={origins} />
      <Pagination
        basePath="/bodega/paquetes"
        page={page}
        total={total}
        params={{ status: sp.status, type: sp.type, origin: sp.origin, q: sp.q }}
      />
    </div>
  );
}
