import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { BrandLogo } from "@/components/brand/logo";
import { PrintLabelButton } from "@/components/bodega/print-label-button";
import { SHIPMENT_LABEL } from "@/lib/constants";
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
  const address = [p?.addressLine1, p?.addressLine2, p?.city, p?.state, p?.country].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-md space-y-4 py-4 print:m-0 print:py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/bodega/paquetes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Volver a paquetes
        </Link>
        <PrintLabelButton
          data={{
            businessName: settings.businessName || "Go Shop",
            shipmentLabel: SHIPMENT_LABEL[pkg.shipmentType],
            originLabel,
            displayCode,
            last4,
            clientName: pkg.client.name,
            nationalId: p?.nationalId ?? null,
            phone: pkg.client.phone ?? null,
            address: address || null,
            trackingCode: pkg.trackingCode,
            packageCount: pkg.packageCount,
            lotNumber: pkg.lotNumber ?? null,
            weightText: pkg.weightKg ? `${pkg.weightKg.toString()} kg` : "—",
            dimsText: dims ? `${dims} cm` : "—",
            contentText: [pkg.store, pkg.description].filter(Boolean).join(" · ") || null,
            pieces: pkg.pieces.map((pc) => ({ trackingCode: pc.trackingCode, last4: lastFourTracking(pc.trackingCode) })),
            dateText: formatDate(pkg.receivedAt ?? pkg.createdAt),
            supportPhone: settings.supportPhone || settings.whatsappNumber || "",
          }}
        />
      </div>

      {/* Etiqueta lista para impresora térmica 4x6" o hoja carta */}
      <article className="space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-5 text-slate-950 shadow-sm print:rounded-none print:border-black print:shadow-none">
        <header className="flex items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
          <BrandLogo name={settings.businessName} logoUrl={settings.logoUrl} className="h-9" />
          <div className="text-right">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {SHIPMENT_LABEL[pkg.shipmentType]}
            </span>
            <span className="font-mono text-xs font-bold uppercase">
              Origen: {originLabel}
            </span>
          </div>
        </header>

        {/* Código de cliente gigante + Últimos 4 dígitos */}
        <section className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border-2 border-slate-900 bg-slate-50 p-3.5">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Código de cliente
            </span>
            <span className="font-mono text-3xl font-black tracking-tight">
              {displayCode}
            </span>
          </div>
          <div className="rounded-lg bg-slate-950 px-3 py-2 text-center text-white">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-300">
              Últ. 4
            </span>
            <span className="font-mono text-2xl font-black tracking-widest">
              {last4}
            </span>
          </div>
        </section>

        {/* Destinatario */}
        <section className="space-y-1 border-b border-dashed border-slate-400 pb-3 text-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Destinatario</p>
          <p className="text-lg font-bold leading-tight">{pkg.client.name}</p>
          {p?.nationalId || pkg.client.phone ? (
            <p className="font-mono text-xs text-slate-700">
              {p?.nationalId ? `CI: ${p.nationalId}` : ""}
              {p?.nationalId && pkg.client.phone ? " · " : ""}
              {pkg.client.phone ? `Tel: ${pkg.client.phone}` : ""}
            </p>
          ) : null}
          {address ? <p className="text-xs text-slate-700">{address}</p> : null}
        </section>

        {/* Guía y detalles del paquete */}
        <section className="space-y-2 text-xs">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Tracking / Guía
            </span>
            <span className="font-mono text-base font-bold break-all">{pkg.trackingCode}</span>
          </div>

          <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-300 p-2.5">
            <div>
              <dt className="text-[10px] uppercase text-slate-500">Bultos</dt>
              <dd className="font-bold">{pkg.packageCount} {pkg.packageCount === 1 ? "paquete" : "paquetes"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">Lote</dt>
              <dd className="font-mono font-bold">{pkg.lotNumber ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">Peso</dt>
              <dd className="font-mono font-bold">{pkg.weightKg ? `${pkg.weightKg.toString()} kg` : "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">Medidas</dt>
              <dd className="font-mono font-bold">{dims ? `${dims} cm` : "—"}</dd>
            </div>
          </dl>

          {pkg.store || pkg.description ? (
            <p className="text-xs text-slate-700">
              <strong>Contenido:</strong> {[pkg.store, pkg.description].filter(Boolean).join(" · ")}
            </p>
          ) : null}

          {pkg.pieces.length > 0 ? (
            <div className="space-y-1 border-t border-dashed border-slate-400 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Sub-paquetes incluidos ({pkg.pieces.length})
              </p>
              <ul className="space-y-0.5 font-mono text-[11px]">
                {pkg.pieces.map((pc, i) => (
                  <li key={pc.id}>
                    #{i + 1} · {pc.trackingCode} <strong>(…{lastFourTracking(pc.trackingCode)})</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <footer className="flex items-center justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
          <span>Fecha: {formatDate(pkg.receivedAt ?? pkg.createdAt)}</span>
          <span className="font-mono">{settings.supportPhone || settings.whatsappNumber || ""}</span>
        </footer>
      </article>
    </div>
  );
}
