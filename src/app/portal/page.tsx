import Link from "next/link";
import { BellRing, FileText, LogOut, Package } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { logout } from "@/actions/auth";
import { LogisticsIllustration } from "@/components/auth/logistics-illustration";
import { PackageCard, type ClientPackage } from "@/components/portal/package-card";
import { PackageFilters } from "@/components/portal/package-filters";
import { PortalQuoteSummary, type ActivePortalAlertItem } from "@/components/portal/portal-quote-summary";
import { PortalDeliveryBanner, type PortalDeliveryItem } from "@/components/portal/portal-delivery-banner";
import type { PortalPaymentAccount } from "@/components/portal/portal-payment-proof-dialog";
import type { DeliveryMethod, DeliveryRequestStatus, PackagePaymentStatus } from "@/lib/constants";
import { PreAlertButton } from "@/components/portal/pre-alert-form";
import { PreAlertsSection, type PreAlertItem } from "@/components/portal/pre-alerts-section";
import { RecentUpdates, type RecentUpdateItem } from "@/components/portal/recent-updates";
import { ProfileDialog } from "@/components/portal/profile-dialog";
import { DeliveryDetails } from "@/components/portal/delivery-details";
import { WarehouseAddresses } from "@/components/portal/warehouse-addresses";
import { SummaryChips } from "@/components/portal/summary-chips";
import { PAGE_SIZE, Pagination, parsePage } from "@/components/ui/pagination";
import { parsePositive, parseWeightRange } from "@/lib/package-filters";
import { formatPackageDims } from "@/lib/package-labels";
import { resolvePackageQuote } from "@/lib/package-pricing";
import { parseOrigin, parseShipment, parseStatus } from "@/services/package-list.service";
import { getSettings } from "@/services/settings.service";
import { getActiveOrigins, getAllOrigins } from "@/services/origins.service";
import { buildWaLink } from "@/lib/whatsapp";

export const metadata = { title: "Mi panel" };

type SP = { status?: string; type?: string; origin?: string; l?: string; w?: string; h?: string; weight?: string; q?: string; bienvenida?: string; page?: string };

export default async function PortalHome(props: { searchParams: Promise<SP> }) {
  const me = await requireRolePage(CLIENT_ROLES);
  const sp = await props.searchParams;
  const page = parsePage(sp.page);

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [user, settings, addresses, grouped, preAlertRows, recentHistory, origins, allOrigins, paymentAccountsRaw] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: me.id },
      select: {
        firstName: true, lastName: true, name: true, email: true, phone: true,
        profile: { select: { clientCode: true, clientNumber: true, nationalId: true, addressLine1: true, state: true, city: true } },
      },
    }),
    getSettings(),
    prisma.warehouseAddress.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    // Contadores SIN filtros: siempre reflejan el total real del cliente
    prisma.package.groupBy({ by: ["status"], where: { clientId: me.id }, _count: { _all: true } }),
    // Pre-alertas activas del cliente (siempre a la vista, independiente de filtros)
    prisma.package.findMany({
      where: { clientId: me.id, status: "PRE_ALERT" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, trackingCode: true, store: true, packageCount: true, description: true,
        origin: true, shipmentType: true, weightKg: true, lengthCm: true, widthCm: true, heightCm: true, createdAt: true,
      },
    }),
    // Movimientos recientes (últimos 7 días, excluyendo la creación inicial de pre-alerta)
    prisma.packageStatusHistory.findMany({
      where: {
        package: { clientId: me.id },
        toStatus: { not: "PRE_ALERT" },
        createdAt: { gte: sevenDaysAgo },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        toStatus: true,
        createdAt: true,
        package: { select: { id: true, trackingCode: true, origin: true } },
      },
    }),
    getActiveOrigins(),
    getAllOrigins(),
    prisma.paymentAccount.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, label: true, method: true, currency: true, details: true, instructions: true },
    }),
  ]);

  const paymentAccounts: PortalPaymentAccount[] = paymentAccountsRaw.map((a) => ({
    id: a.id,
    label: a.label,
    method: a.method,
    currency: a.currency,
    details: (a.details && typeof a.details === "object" && !Array.isArray(a.details)
      ? a.details
      : {}) as Record<string, string>,
    instructions: a.instructions,
  }));

  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const active = total - (counts.DELIVERED ?? 0);

  // ───── Filtros (siempre acotados al cliente de la SESIÓN) ─────
  const status = parseStatus(sp.status);
  const shipmentType = parseShipment(sp.type);
  const origin = parseOrigin(sp.origin);
  const l = parsePositive(sp.l);
  const w = parsePositive(sp.w);
  const h = parsePositive(sp.h);
  const weight = parseWeightRange(sp.weight);
  const q = sp.q?.trim().slice(0, 60);
  const hasFilters = !!(status || shipmentType || origin || l || w || h || weight || q);

  const makeWhere = (includePieces: boolean): Prisma.PackageWhereInput => ({
    clientId: me.id,
    // Sin filtros, evitamos duplicar visualmente las pre-alertas que ya se muestran arriba en «Mis pre-alertas»
    ...(status ? { status } : !hasFilters ? { status: { not: "PRE_ALERT" } } : {}),
    ...(shipmentType ? { shipmentType } : {}),
    ...(origin ? { origin } : {}),
    ...(l ? { lengthCm: { gte: l } } : {}),
    ...(w ? { widthCm: { gte: w } } : {}),
    ...(h ? { heightCm: { gte: h } } : {}),
    ...(weight ? { weightKg: { ...(weight.min !== undefined ? { gte: weight.min } : {}), ...(weight.max !== undefined ? { lte: weight.max } : {}) } } : {}),
    ...(q
      ? {
          OR: [
            { trackingCode: { contains: q.toUpperCase() } },
            ...(includePieces ? [{ pieces: { some: { trackingCode: { contains: q.toUpperCase() } } } }] : []),
            { lotNumber: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { store: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  });

  const baseSelect = {
    id: true, trackingCode: true, description: true, store: true, packageCount: true, photoUrl: true, lotNumber: true, origin: true, status: true, shipmentType: true,
    weightKg: true, lengthCm: true, widthCm: true, heightCm: true,
    estimatedArrivalDate: true, deliveredDate: true, receivedAt: true,
    order: { select: { id: true, number: true } }, // orden vinculada (badge «Orden #10»)
  } satisfies Prisma.PackageSelect;

  type PortalPkgRow = Prisma.PackageGetPayload<{ select: typeof baseSelect }> & {
    volumeAmount?: { toString(): string } | null;
    rateUnit?: string | null;
    rateCurrency?: string | null;
    ratePerKg?: { toString(): string } | null;
    rateExchangeToUsd?: { toString(): string } | null;
    paymentStatus?: string | null;
    pieces?: { id: string; trackingCode: string; description: string | null; images: { id: string; url: string }[] }[];
  };

  let pkgs: PortalPkgRow[];
  let listTotal: number;
  try {
    const whereWithPieces = makeWhere(true);
    [pkgs, listTotal] = await Promise.all([
      prisma.package.findMany({
        where: whereWithPieces,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
        select: {
          ...baseSelect,
          volumeAmount: true,
          rateUnit: true,
          rateCurrency: true,
          ratePerKg: true,
          rateExchangeToUsd: true,
          paymentStatus: true,
          pieces: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              trackingCode: true,
              description: true,
              images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
            },
          },
        },
      }),
      prisma.package.count({ where: whereWithPieces }),
    ]);
  } catch {
    const whereFallback = makeWhere(false);
    [pkgs, listTotal] = await Promise.all([
      prisma.package.findMany({
        where: whereFallback,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
        select: baseSelect,
      }),
      prisma.package.count({ where: whereFallback }),
    ]);
  }

  // Paquetes activos (no entregados ni pre-alerta) para mostrar el AVISO inmediato de paquete + total a pagar
  type ActiveForQuoteRow = {
    id: string;
    trackingCode: string;
    status: string;
    description: string | null;
    store: string | null;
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
    paymentStatus?: string | null;
    deliveryMethod?: string | null;
    deliveryStatus?: string | null;
    deliveryAgency?: string | null;
    deliveryAddress?: string | null;
    deliveryNotes?: string | null;
  };
  let activeForQuote: ActiveForQuoteRow[] = [];
  try {
    activeForQuote = await prisma.package.findMany({
      where: { clientId: me.id, status: { notIn: ["DELIVERED", "PRE_ALERT"] } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        trackingCode: true,
        status: true,
        description: true,
        store: true,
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
        paymentStatus: true,
        deliveryMethod: true,
        deliveryStatus: true,
        deliveryAgency: true,
        deliveryAddress: true,
        deliveryNotes: true,
      },
    });
  } catch {
    activeForQuote = await prisma.package.findMany({
      where: { clientId: me.id, status: { notIn: ["DELIVERED", "PRE_ALERT"] } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        trackingCode: true,
        status: true,
        description: true,
        store: true,
        origin: true,
        weightKg: true,
        lengthCm: true,
        widthCm: true,
        heightCm: true,
      },
    });
  }

  const normalizePayStatus = (v: string | null | undefined): PackagePaymentStatus =>
    v === "PAID" || v === "PROOF_SENT" ? v : "UNPAID";

  const deliveryItems: PortalDeliveryItem[] = activeForQuote.map((ap) => ({
    id: ap.id,
    trackingCode: ap.trackingCode,
    status: ap.status,
    deliveryMethod:
      ap.deliveryMethod === "PICKUP" || ap.deliveryMethod === "DELIVERY" || ap.deliveryMethod === "NATIONAL_SHIPPING"
        ? (ap.deliveryMethod as DeliveryMethod)
        : null,
    deliveryStatus:
      ap.deliveryStatus === "REQUESTED" || ap.deliveryStatus === "CONFIRMED" || ap.deliveryStatus === "COMPLETED"
        ? (ap.deliveryStatus as DeliveryRequestStatus)
        : null,
    deliveryAgency: ap.deliveryAgency ?? null,
    deliveryAddress: ap.deliveryAddress ?? null,
    deliveryNotes: ap.deliveryNotes ?? null,
  }));

  let clientPreferentialRates: unknown = null;
  try {
    const prefRow = await prisma.clientProfile.findUnique({
      where: { userId: me.id },
      select: { preferentialRates: true },
    });
    clientPreferentialRates = prefRow?.preferentialRates ?? null;
  } catch {
    clientPreferentialRates = null;
  }

  const alertItems: ActivePortalAlertItem[] = activeForQuote.map((ap) => ({
    id: ap.id,
    trackingCode: ap.trackingCode,
    description: ap.description,
    store: ap.store,
    origin: ap.origin,
    paymentStatus: normalizePayStatus(ap.paymentStatus),
    quote: resolvePackageQuote(
      {
        origin: ap.origin,
        weightKg: ap.weightKg?.toString(),
        volumeAmount: ap.volumeAmount?.toString(),
        lengthCm: ap.lengthCm?.toString(),
        widthCm: ap.widthCm?.toString(),
        heightCm: ap.heightCm?.toString(),
        rateUnit: ap.rateUnit,
        rateCurrency: ap.rateCurrency,
        ratePerKg: ap.ratePerKg?.toString(),
        rateExchangeToUsd: ap.rateExchangeToUsd?.toString(),
      },
      allOrigins,
      clientPreferentialRates,
    ),
  }));

  const list: ClientPackage[] = pkgs.map((p) => {
    const weightStr = p.weightKg?.toString() ?? null;
    const quote = resolvePackageQuote(
      {
        origin: p.origin,
        weightKg: weightStr,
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
      clientPreferentialRates,
    );
    return {
      id: p.id, trackingCode: p.trackingCode, description: p.description, store: p.store, packageCount: p.packageCount, photoUrl: p.photoUrl, pieces: p.pieces ?? [], lotNumber: p.lotNumber,
      origin: p.origin, order: p.order, status: p.status, shipmentType: p.shipmentType,
      weightKg: weightStr,
      dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
      quote,
      paymentStatus: normalizePayStatus(p.paymentStatus),
      estimatedArrivalDate: p.estimatedArrivalDate, deliveredDate: p.deliveredDate, receivedAt: p.receivedAt,
    };
  });

  const preAlerts: PreAlertItem[] = preAlertRows.map((p) => ({
    id: p.id,
    trackingCode: p.trackingCode,
    store: p.store,
    packageCount: p.packageCount,
    description: p.description,
    origin: p.origin,
    shipmentType: p.shipmentType,
    weightKg: p.weightKg?.toString() ?? null,
    lengthCm: p.lengthCm?.toString() ?? null,
    widthCm: p.widthCm?.toString() ?? null,
    heightCm: p.heightCm?.toString() ?? null,
    dims: formatPackageDims(p.lengthCm, p.widthCm, p.heightCm),
    createdAt: p.createdAt,
  }));

  const recentUpdates: RecentUpdateItem[] = recentHistory.map((h) => ({
    id: h.id,
    packageId: h.package.id,
    trackingCode: h.package.trackingCode,
    origin: h.package.origin,
    toStatus: h.toStatus,
    createdAt: h.createdAt,
  }));

  const profile = user.profile;
  const clientCode = profile?.clientCode ?? "—";
  const first = user.firstName ?? user.name.split(" ")[0];
  const fullName = user.name;

  // Botón «Cotizar por WhatsApp»: mensaje pre-redactado con el Código de Cliente
  const quoteUrl = settings.whatsappNumber
    ? buildWaLink(settings.whatsappNumber, `Hola, soy el cliente #${clientCode} y me gustaría solicitar una cotización`)
    : null;

  return (
    <>
      {sp.bienvenida ? (
        <p role="status" className="rounded-xl border border-brand/40 bg-accent px-4 py-3 text-sm text-accent-foreground">
          ¡Tu cuenta está lista! Tu Código de Cliente es <strong className="font-mono">{clientCode}</strong>. Compártelo cuando nos escribas para que te identifiquemos al instante.
        </p>
      ) : null}

      {/* ───── Cabecera ───── */}
      <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-card to-muted/60 p-6 shadow-sm sm:p-10">
        <LogisticsIllustration className="pointer-events-none absolute inset-0 h-full w-full text-primary/[0.17]" />
        <div className="relative space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-wide text-muted-foreground">Bienvenido(a),</p>
              <h1 className="font-display text-3xl font-bold uppercase leading-tight tracking-tight sm:text-4xl">{first} {user.lastName ?? ""}</h1>
              <div data-tour="c-id" className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-secondary px-4 py-1.5 text-sm font-semibold" title={`Código completo: ${clientCode}`}>ID CLI: {profile?.clientNumber ?? "—"}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold uppercase text-accent-foreground">
                  <Package className="h-4 w-4" /> {active} {active === 1 ? "paquete activo" : "paquetes activos"}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form action={logout}>
                <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold uppercase tracking-wide text-primary-foreground shadow-sm hover:bg-primary/90">
                  <LogOut className="h-4 w-4" /> Logout
                </button>
              </form>
              <ProfileDialog
                data={{
                  firstName: user.firstName ?? user.name.split(" ")[0] ?? "",
                  lastName: user.lastName ?? user.name.split(" ").slice(1).join(" "),
                  email: user.email ?? "",
                  phone: user.phone ?? "",
                  address: profile?.addressLine1 ?? "",
                  state: profile?.state ?? "",
                  city: profile?.city ?? "",
                  nationalId: profile?.nationalId ?? "",
                  clientCode,
                }}
              />
            </div>
          </div>

          <SummaryChips counts={counts} active={status} />

          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <PreAlertButton defaultOrigin={settings.defaultPackageOrigin} origins={origins} />
            <a
              href="#pre-alertas"
              className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-4 text-sm font-semibold uppercase tracking-wide text-foreground shadow-sm transition hover:bg-muted"
            >
              <BellRing className="h-4 w-4 text-brand" />
              <span>Ver pre-alertas</span>
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                {preAlerts.length}
              </span>
            </a>
            {quoteUrl ? (
              <a
                data-tour="c-quote-wa"
                href={quoteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 text-sm font-bold uppercase tracking-wide text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 sm:px-5"
              >
                <WhatsAppGlyph /> Cotizar por WhatsApp
              </a>
            ) : null}
            <Link
              data-tour="c-quote-detail"
              href="/portal/cotizar"
              className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-bold uppercase tracking-wide text-primary-foreground shadow-md shadow-black/10 transition hover:bg-primary/90 sm:px-5"
            >
              <FileText className="h-4 w-4" /> Cotización detallada
            </Link>
          </div>
        </div>
      </section>

      {/* ───── Actualizaciones recientes in-app (últimos 7 días) ───── */}
      <RecentUpdates items={recentUpdates} />

      {/* ───── Cotización automática lista + Precio total a pagar + Botón al asesor por WhatsApp ───── */}
      <PortalQuoteSummary
        items={alertItems}
        clientCode={clientCode}
        whatsappNumber={settings.whatsappNumber}
        origins={origins}
        paymentAccounts={paymentAccounts}
      />

      {/* ───── Banner de opciones de retiro / delivery / envío nacional ───── */}
      <PortalDeliveryBanner
        items={deliveryItems}
        defaultAddress={[profile?.addressLine1, profile?.city, profile?.state].filter(Boolean).join(", ")}
      />

      {/* ───── Mis pre-alertas (siempre a la vista) ───── */}
      <PreAlertsSection items={preAlerts} defaultOrigin={settings.defaultPackageOrigin} origins={origins} />

      {/* ───── Buscador y filtros ───── */}
      <PackageFilters values={{ status: sp.status, type: sp.type, origin: sp.origin, l: sp.l, w: sp.w, h: sp.h, weight: sp.weight, q: sp.q }} hasFilters={hasFilters} origins={origins} />

      {/* ───── Lista de paquetes ───── */}
      <section data-tour="c-list" className="space-y-3" aria-live="polite">
        <h2 className="font-display text-xl font-semibold">{hasFilters ? `Resultados (${listTotal})` : "Mis envíos"}</h2>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card/70 p-10 text-center text-muted-foreground">
            {hasFilters
              ? "No se encontraron envíos con esos filtros."
              : preAlerts.length > 0
                ? "Tus envíos en proceso aparecerán aquí apenas lleguen al almacén. Mientras tanto puedes revisar tus pre-alertas arriba."
                : "Aún no tienes envíos. Pulsa «Pre-alertar paquete» cuando hagas una compra."}
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((p) => (
              <PackageCard key={p.id} pkg={p} clientCode={clientCode} whatsappNumber={settings.whatsappNumber} />
            ))}
          </ul>
        )}
        <Pagination
          basePath="/portal"
          page={page}
          total={listTotal}
          params={{ status: sp.status, type: sp.type, origin: sp.origin, l: sp.l, w: sp.w, h: sp.h, weight: sp.weight, q: sp.q }}
        />
      </section>

      {/* ───── Datos de envío: almacenes, instrucciones y etiquetas ───── */}
      <WarehouseAddresses
        addresses={addresses}
        whatsappNumber={settings.whatsappNumber}
        origins={origins}
        client={{
          code: clientCode,
          clientNumber: profile?.clientNumber ?? null,
          name: fullName,
          phone: user.phone ?? "",
          city: profile?.city ?? "",
          state: profile?.state ?? "",
          address: profile?.addressLine1 ?? "",
        }}
      />

      {/* ───── Datos de entrega ───── */}
      <DeliveryDetails
        client={{
          fullName, clientCode, phone: user.phone ?? "", email: user.email ?? "",
          address: profile?.addressLine1 ?? "", city: profile?.city ?? "", state: profile?.state ?? "",
        }}
      />
    </>
  );
}

function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21l1.65-4.9A8.5 8.5 0 1 1 8 19.4L3 21Z" />
      <path d="M9 10c0 3 2 5 5 5l1.5-1.5-2-1-1 .8c-.9-.4-1.6-1.1-2-2l.8-1-1-2L9 10Z" />
    </svg>
  );
}
