import Link from "next/link";
import { LogOut, Search, Boxes, ArrowLeft } from "lucide-react";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { logout } from "@/actions/auth";
import { prisma } from "@/lib/prisma";
import { getActiveOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { BrandLogo } from "@/components/brand/logo";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { PortalAmbientBackdrop } from "@/components/portal/ambient-backdrop";
import { TourProvider } from "@/components/tour/tour-provider";
import { getToursSeen } from "@/services/tours.service";

export const dynamic = "force-dynamic";

// Zona de bodega: navegación mínima. Ningún enlace ni dato de finanzas/administración.
export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRolePage(WAREHOUSE_ROLES);
  const [settings, seen, origins] = await Promise.all([getSettings(), getToursSeen(user.id), getActiveOrigins()]);
  let staffOrigin: string | null = null;
  try {
    const meDb = await prisma.user.findUnique({ where: { id: user.id }, select: { warehouseOrigin: true } });
    staffOrigin = meDb?.warehouseOrigin ?? null;
  } catch {
    staffOrigin = null;
  }
  return (
    <TourProvider areas={["warehouse"]} seen={seen} welcomeTourId="wh-search" homePath="/bodega" helpPath={user.role === "ADMIN" ? "/admin/ayuda" : undefined}>
    <div className="relative min-h-screen bg-background print:min-h-0 print:bg-white">
      <div className="print:hidden">
        <PortalAmbientBackdrop subtle />
      </div>
      <header className="relative z-10 border-b bg-card/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <BrandLogo name={settings.businessName} logoUrl={settings.logoUrl} className="h-9" />
              <p className="text-xs text-muted-foreground">Bodega · {user.name}</p>
            </div>
            {staffOrigin ? <OriginBadge origin={staffOrigin} origins={origins} /> : null}
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/bodega" className="inline-flex items-center gap-1.5 hover:text-primary"><Search className="h-4 w-4" /> Buscar cliente</Link>
            <Link href="/bodega/paquetes" className="inline-flex items-center gap-1.5 hover:text-primary"><Boxes className="h-4 w-4" /> Paquetes</Link>
            {user.role === "ADMIN" ? (
              <Link href="/admin" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Panel admin</Link>
            ) : null}
            <form action={logout}>
              <button type="submit" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /> Salir</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="relative z-10 mx-auto max-w-7xl p-4 pb-24 sm:p-6 sm:pb-24 print:m-0 print:max-w-none print:p-0">{children}</main>
    </div>
    </TourProvider>
  );
}
