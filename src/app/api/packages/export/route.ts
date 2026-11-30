import { NextResponse } from "next/server";
import { requireRole } from "@/lib/dal";
import { PACKAGE_PAYMENT_LABEL, SHIPMENT_LABEL } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { getPackageStatusLabel, lastFourTracking } from "@/lib/package-labels";
import { rateLimit } from "@/lib/rate-limit";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { getAllOrigins } from "@/services/origins.service";
import { listPackageRows, parseOrigin, parsePaymentStatus, parseShipment, parseStatus } from "@/services/package-list.service";

export const runtime = "nodejs";

function csvCell(val: unknown): string {
  let s = val === null || val === undefined ? "" : String(val);
  // Mitiga inyección de fórmulas en Excel (CSV injection), incluso con espacios previos
  if (/^[\s]*[=+\-@]|^[\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(req: Request) {
  let actor;
  try {
    actor = await requireRole(WAREHOUSE_ROLES);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    rateLimit(`pkg-export:${actor.id}`, 15, 60_000);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof AppError ? e.message : "Demasiadas exportaciones seguidas." },
      { status: 429 },
    );
  }

  const isAdmin = actor.role === "ADMIN";
  const { searchParams } = new URL(req.url);
  const status = parseStatus(searchParams.get("status") ?? undefined);
  const shipmentType = parseShipment(searchParams.get("type") ?? undefined);
  const origin = parseOrigin(searchParams.get("origin") ?? undefined);
  const paymentStatus = isAdmin ? parsePaymentStatus(searchParams.get("paymentStatus") ?? undefined) : undefined;
  const lot = searchParams.get("lot")?.trim().slice(0, 60) || undefined;
  const q = searchParams.get("q")?.trim().slice(0, 60) || undefined;

  const [rows, origins] = await Promise.all([
    listPackageRows({ status, shipmentType, origin, lot, paymentStatus, q, take: 2000 }),
    getAllOrigins(),
  ]);

  const headers = [
    "Tracking",
    "Ultimos 4",
    "Sub-paquetes",
    "Lote",
    "Codigo Cliente",
    "Cliente",
    "Origen / Bodega",
    "Tipo Envio",
    "Estado",
    "Cantidad",
    "Peso (kg)",
    "Volumen",
    "Medidas (cm)",
    ...(isAdmin ? ["Monto", "Moneda", "Tarifa Preferencial", "Estado Pago", "Pagado el"] : []),
    "Tienda",
    "Descripcion",
    "Recibido",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) {
    const originLabel = origins.find((o) => o.code === r.origin)?.label ?? r.origin;
    const subTrackings = r.pieces.map((p) => p.trackingCode).join(" | ");
    const volumeText = r.quote && r.quote.rateUnit !== "KG" ? `${r.quote.quantity} ${r.quote.unitLabel}` : "";
    lines.push(
      [
        r.trackingCode,
        lastFourTracking(r.trackingCode),
        subTrackings,
        r.lotNumber ?? "",
        r.clientCode,
        r.clientName,
        originLabel,
        SHIPMENT_LABEL[r.shipmentType],
        getPackageStatusLabel(r.status, r.origin, origins),
        r.packageCount,
        r.weightKg ?? "",
        volumeText,
        r.dims ?? "",
        ...(isAdmin
          ? [
              r.quote ? r.quote.sourceTotal : "",
              r.quote ? r.quote.rateCurrency : "",
              r.quote?.isPreferential ? "SI" : "NO",
              PACKAGE_PAYMENT_LABEL[r.paymentStatus],
              r.paidAt ?? "",
            ]
          : []),
        r.store ?? "",
        r.description ?? "",
        r.receivedAt ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  const safeLot = lot ? lot.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) : "";
  const filename = safeLot ? `manifiesto-lote-${safeLot}-${dateTag}.csv` : `paquetes-${dateTag}.csv`;
  const csv = "\uFEFF" + lines.join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
