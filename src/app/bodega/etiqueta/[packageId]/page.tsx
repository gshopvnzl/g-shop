import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { PackageLabelView } from "@/components/bodega/package-label-view";
import { formatClientCodeForOrigin } from "@/lib/client-code";
import { formatPackageDims, lastFourTracking } from "@/lib/package-labels";
import { getAllOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Etiqueta de paquete" };

export default async function PackageLabelPage(props: { params: Promise<{ packageId: string }> }) {
  await requireRolePage(WAREHOUSE_ROLES);
  const { packageId } = await props.params;

  const [settings, origins, pkg] = await Promise.all([
    getSettings(),
    getAllOrigins(),
    prisma.package.findUnique({
      where: { id: packageId },
      select: {
        id: true,
        trackingCode: true,
        origin: true,
        shipmentType: true,
        lotNumber: true,
        store: true,
        description: true,
        packageCount: true,
        weightKg: true,
        lengthCm: true,
        widthCm: true,
        heightCm: true,
        receivedAt: true,
        createdAt: true,
        client: {
          select: {
            name: true,
            phone: true,
            profile: {
              select: {
                clientCode: true,
                clientNumber: true,
                nationalId: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                country: true,
              },
            },
          },
        },
        pieces: {
          orderBy: { createdAt: "asc" },
          select: { id: true, trackingCode: true, description: true },
        },
      },
    }),
  ]);

  if (!pkg) notFound();

  const p = pkg.client.profile;
  const displayCode = formatClientCodeForOrigin(p?.clientCode ?? "—", p?.clientNumber ?? null, pkg.origin, origins);
  const originLabel = origins.find((o) => o.code === pkg.origin)?.label ?? pkg.origin;
  const last4 = lastFourTracking(pkg.trackingCode);
  const dims = formatPackageDims(pkg.lengthCm, pkg.widthCm, pkg.heightCm);
  const destinationCity = [p?.city, p?.state].filter(Boolean).join(", ") || p?.country || "Destino";
  const address = [p?.addressLine1, p?.addressLine2, p?.city, p?.state, p?.country].filter(Boolean).join(", ");
  const companyPhone = settings.supportPhone || settings.whatsappNumber || "";
  const contentTitle = [pkg.store, pkg.description].filter(Boolean).join(" · ") || pkg.trackingCode;

  return (
    <PackageLabelView
      data={{
        businessName: settings.businessName || "Go Shop",
        logoUrl: settings.logoUrl,
        shipmentType: pkg.shipmentType,
        originLabel,
        displayCode,
        last4,
        companyPhone,
        destinationCity,
        clientName: pkg.client.name,
        nationalId: p?.nationalId ?? null,
        clientPhone: pkg.client.phone ?? null,
        address: address || null,
        trackingCode: pkg.trackingCode,
        packageCount: pkg.packageCount,
        lotNumber: pkg.lotNumber ?? null,
        weightText: pkg.weightKg ? `${pkg.weightKg.toString()} kg` : "—",
        dimsText: dims ? `${dims} cm` : "—",
        contentTitle,
        pieces: pkg.pieces.map((pc) => ({
          id: pc.id,
          trackingCode: pc.trackingCode,
          last4: lastFourTracking(pc.trackingCode),
        })),
        dateText: formatDate(pkg.receivedAt ?? pkg.createdAt),
      }}
    />
  );
}
