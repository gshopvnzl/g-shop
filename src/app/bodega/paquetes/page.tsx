import Link from "next/link";
import { Download, Search } from "lucide-react";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { LotBatchAction } from "@/components/bodega/lot-batch-action";
import { PackageTable } from "@/components/bodega/package-table";
import {
  listActiveLots,
  listPackageRowsPage,
  parseOrigin,
  parsePaymentStatus,
  parseShipment,
  parseStatus,
} from "@/services/package-list.service";
import { getActiveOrigins } from "@/services/origins.service";
import { PACKAGE_PAYMENT_LABEL, PACKAGE_STATUS_LABEL, SHIPMENT_LABEL } from "@/lib/constants";
import { PACKAGE_STATUSES } from "@/lib/package-flow";

export const metadata = { title: "Bodega · Paquetes" };

export default async function WarehousePackagesPage(props: {
  searchParams: Promise<{ status?: string; type?: string; origin?: string; lot?: string; paymentStatus?: string; q?: string; page?: string }>;
}) {
  const user = await requireRolePage(WAREHOUSE_ROLES);
  const sp = await props.searchParams;
  const status = parseStatus(sp.status);
  const shipmentType = parseShipment(sp.type);
  const origin = parseOrigin(sp.origin);
  const paymentStatus = parsePaymentStatus(sp.paymentStatus);
  const lot = sp.lot?.trim() || undefined;
  const page = parsePage(sp.page);
  const [{ rows, total }, origins, activeLots] = await Promise.all([
    listPackageRowsPage({ status, shipmentType, origin, lot, paymentStatus, q: sp.q, page, pageSize: PAGE_SIZE }),
    getActiveOrigins(),
    listActiveLots(),
  ]);

  const exportParams = new URLSearchParams();
  if (status) exportParams.set("status", status);
  if (shipmentType) exportParams.set("type", shipmentType);
  if (origin) exportParams.set("origin", origin);
  if (lot) exportParams.set("lot", lot);
  if (paymentStatus) exportParams.set("paymentStatus", paymentStatus);
  if (sp.q?.trim()) exportParams.set("q", sp.q.trim());
  const exportHref = `/api/packages/export${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Paquetes</h1>
          <p className="text-sm text-muted-foreground">Selecciona varios o mueve un lote completo de una sola vez.</p>
        </div>
        <a data-tour="pkg-export" href={exportHref} className={buttonVariants({ variant: "outline" })}>
          <Download className="h-4 w-4" /> Exportar Excel (CSV)
        </a>
      </div>

      {activeLots.length > 0 ? <LotBatchAction lots={activeLots} /> : null}

      <form data-tour="pkg-filters" className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card/90 p-3 shadow-sm" role="search">
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Guía, tienda, lote, código o nombre" className="h-10 max-w-xs rounded-xl" aria-label="Buscar paquetes" />
        <Select name="status" defaultValue={status ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[13.5rem]" aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {PACKAGE_STATUSES.map((s) => <option key={s} value={s}>{PACKAGE_STATUS_LABEL[s]}</option>)}
        </Select>
        <Select name="paymentStatus" defaultValue={paymentStatus ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[11.5rem]" aria-label="Filtrar por cobro">
          <option value="">Todos los cobros</option>
          {Object.entries(PACKAGE_PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select name="type" defaultValue={shipmentType ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[10.5rem]" aria-label="Filtrar por tipo de envío">
          <option value="">Todos los envíos</option>
          {Object.entries(SHIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select name="origin" defaultValue={origin ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[10.5rem]" aria-label="Filtrar por origen">
          <option value="">Todos los orígenes</option>
          {origins.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </Select>
        {activeLots.length > 0 ? (
          <Select name="lot" defaultValue={lot ?? ""} className="h-10 w-full rounded-xl sm:w-auto sm:min-w-[10rem]" aria-label="Filtrar por lote">
            <option value="">Todos los lotes</option>
            {activeLots.map((l) => (
              <option key={l.lotNumber} value={l.lotNumber}>
                Lote {l.lotNumber} ({l.count})
              </option>
            ))}
          </Select>
        ) : null}
        <Button type="submit" variant="outline" className="h-10 rounded-xl"><Search className="h-4 w-4" /> Filtrar</Button>
        <Link href="/bodega/paquetes" className={buttonVariants({ variant: "ghost", className: "h-10 rounded-xl" })}>Limpiar</Link>
      </form>
      <PackageTable rows={rows} role={user.role} origins={origins} />
      <Pagination
        basePath="/bodega/paquetes"
        page={page}
        total={total}
        params={{ status: sp.status, type: sp.type, origin: sp.origin, lot: sp.lot, paymentStatus: sp.paymentStatus, q: sp.q }}
      />
    </div>
  );
}
