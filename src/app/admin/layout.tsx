import { requireAdminPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/services/settings.service";
import { AdminNav } from "@/components/layout/admin-nav";
import { PortalAmbientBackdrop } from "@/components/portal/ambient-backdrop";
import { TourProvider } from "@/components/tour/tour-provider";
import { getToursSeen } from "@/services/tours.service";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const [settings, seen, quotesResponded, pendingPayments, preAlerts] = await Promise.all([
    getSettings(),
    getToursSeen(user.id),
    prisma.order.count({ where: { status: "QUOTED", quoteRespondedAt: { not: null } } }),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.package.count({ where: { status: "PRE_ALERT" } }),
  ]);
  return (
    <TourProvider areas={["admin", "warehouse"]} seen={seen} welcomeTourId="admin-start" homePath="/admin" helpPath="/admin/ayuda">
      <div className="relative min-h-screen bg-background md:flex">
        <PortalAmbientBackdrop subtle />
        <AdminNav
          businessName={settings.businessName}
          logoUrl={settings.logoUrl}
          userName={user.name}
          badges={{
            "/admin/orders": quotesResponded,
            "/admin/payments": pendingPayments,
            "/admin/packages": preAlerts,
          }}
        />
        <main className="relative z-10 min-w-0 flex-1 p-4 pb-28 sm:p-6 sm:pb-28 md:p-8 md:pb-28">{children}</main>
      </div>
    </TourProvider>
  );
}
