import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import { requireRole } from "@/lib/dal";
import { PACKAGE_PAYMENT_LABEL, PACKAGE_STATUS_LABEL, SHIPMENT_LABEL } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { getPackageStatusLabel, lastFourTracking } from "@/lib/package-labels";
import { formatMultiCurrencyTotal } from "@/lib/package-pricing";
import { rateLimit } from "@/lib/rate-limit";
import { WAREHOUSE_ROLES } from "@/lib/roles";
import { getAllOrigins } from "@/services/origins.service";
import { listPackageRows, parseOrigin, parsePaymentStatus, parseShipment, parseStatus } from "@/services/package-list.service";
import { getSettings } from "@/services/settings.service";

export const runtime = "nodejs";

/** Evita inyección de fórmulas en Excel (CSV / XLSX). */
function safeText(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/^[\s]*[=+\-@]|^[\t\r]/.test(s)) return `'${s}`;
  return s;
}

function csvCell(val: unknown): string {
  const s = safeText(val);
  if (/[";,\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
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
  const format = searchParams.get("format")?.toLowerCase() === "csv" ? "csv" : "xlsx";
  const status = parseStatus(searchParams.get("status") ?? undefined);
  const shipmentType = parseShipment(searchParams.get("type") ?? undefined);
  const origin = parseOrigin(searchParams.get("origin") ?? undefined);
  const paymentStatus = isAdmin ? parsePaymentStatus(searchParams.get("paymentStatus") ?? undefined) : undefined;
  const lot = searchParams.get("lot")?.trim().slice(0, 60) || undefined;
  const q = searchParams.get("q")?.trim().slice(0, 60) || undefined;

  const [rows, origins, settings] = await Promise.all([
    listPackageRows({ status, shipmentType, origin, lot, paymentStatus, q, take: 2000 }),
    getAllOrigins(),
    getSettings(),
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  const safeLot = lot ? lot.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) : "";
  const baseName = safeLot ? `manifiesto-lote-${safeLot}-${dateTag}` : `manifiesto-paquetes-${dateTag}`;

  // Respaldo CSV (compatible con Excel en español usando separador ';')
  if (format === "csv") {
    const headers = [
      "Tracking",
      "Últimos 4",
      "Sub-paquetes",
      "Lote",
      "Código Cliente",
      "Cliente",
      "Origen / Bodega",
      "Tipo Envío",
      "Estado",
      "Bultos",
      "Peso (kg)",
      "Volumen",
      "Medidas (cm)",
      ...(isAdmin ? ["Monto", "Moneda", "Tarifa Pref.", "Estado Pago", "Pagado el"] : []),
      "Tienda",
      "Descripción",
      "Recibido",
    ];
    const lines = ["sep=;", headers.map(csvCell).join(";")];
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
          .join(";"),
      );
    }
    return new NextResponse("\uFEFF" + lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // ───────────── Excel real (.xlsx) con formato profesional ─────────────
  const wb = new ExcelJS.Workbook();
  wb.creator = settings.businessName || "Go Shop";
  wb.created = new Date();

  const ws = wb.addWorksheet("Manifiesto", {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  type ColDef = { key: string; header: string; minWidth: number; maxWidth: number; align?: "left" | "center" | "right" };
  const cols: ColDef[] = [
    { key: "tracking", header: "Tracking / Guía", minWidth: 22, maxWidth: 34, align: "left" },
    { key: "last4", header: "Últ. 4", minWidth: 9, maxWidth: 10, align: "center" },
    { key: "lot", header: "Lote", minWidth: 12, maxWidth: 18, align: "center" },
    { key: "clientCode", header: "Cód. Cliente", minWidth: 14, maxWidth: 16, align: "center" },
    { key: "clientName", header: "Cliente", minWidth: 20, maxWidth: 30, align: "left" },
    { key: "origin", header: "Bodega / Origen", minWidth: 16, maxWidth: 22, align: "left" },
    { key: "shipment", header: "Envío", minWidth: 11, maxWidth: 14, align: "center" },
    { key: "status", header: "Estado", minWidth: 20, maxWidth: 26, align: "left" },
    { key: "count", header: "Bultos", minWidth: 9, maxWidth: 10, align: "center" },
    { key: "weight", header: "Peso (kg)", minWidth: 11, maxWidth: 13, align: "right" },
    { key: "volume", header: "Volumen", minWidth: 12, maxWidth: 16, align: "right" },
    { key: "dims", header: "Medidas (cm)", minWidth: 15, maxWidth: 18, align: "center" },
    ...(isAdmin
      ? [
          { key: "amount", header: "Monto", minWidth: 13, maxWidth: 16, align: "right" as const },
          { key: "paymentStatus", header: "Estado Pago", minWidth: 22, maxWidth: 26, align: "center" as const },
          { key: "paidAt", header: "Pagado el", minWidth: 13, maxWidth: 16, align: "center" as const },
        ]
      : []),
    { key: "pieces", header: "Sub-paquetes", minWidth: 16, maxWidth: 34, align: "left" },
    { key: "store", header: "Tienda", minWidth: 14, maxWidth: 22, align: "left" },
    { key: "description", header: "Descripción", minWidth: 18, maxWidth: 34, align: "left" },
    { key: "receivedAt", header: "Recibido", minWidth: 13, maxWidth: 16, align: "center" },
  ];

  const colCount = cols.length;
  const lastColLetter = ws.getColumn(colCount).letter;

  // Fila 1: Título principal
  const brand = (settings.businessName || "Go Shop").toUpperCase();
  const titleText = safeLot ? `MANIFIESTO DE CARGA · ${brand} · LOTE ${lot}` : `MANIFIESTO DE CARGA · ${brand}`;
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = titleText;
  titleCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 30;

  // Fila 2: Subtítulo con fecha y filtros activos
  const filterBits: string[] = [];
  if (origin) filterBits.push(`Origen: ${origins.find((o) => o.code === origin)?.label ?? origin}`);
  if (status) filterBits.push(`Estado: ${PACKAGE_STATUS_LABEL[status]}`);
  if (shipmentType) filterBits.push(`Envío: ${SHIPMENT_LABEL[shipmentType]}`);
  if (paymentStatus) filterBits.push(`Pago: ${PACKAGE_PAYMENT_LABEL[paymentStatus]}`);
  if (lot) filterBits.push(`Lote: ${lot}`);
  if (q) filterBits.push(`Búsqueda: "${q}"`);

  const fechaHoy = new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
  ws.mergeCells(`A2:${lastColLetter}2`);
  const subCell = ws.getCell("A2");
  subCell.value = `Generado: ${fechaHoy}  ·  ${rows.length} paquete(s)${filterBits.length ? `  ·  Filtros: ${filterBits.join(" | ")}` : ""}`;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF475569" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  // Fila 3: Separador limpio
  ws.getRow(3).height = 8;

  // Fila 4: Encabezados de tabla
  const headerRow = ws.getRow(4);
  headerRow.height = 26;
  cols.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = c.header;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: c.align ?? "left", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "medium", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
  });

  // Auto-filtro en los encabezados
  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: Math.max(4, 4 + rows.length), column: colCount },
  };

  // Control de anchos automáticos
  const maxLengths = cols.map((c) => c.header.length + 2);
  let totalBultos = 0;
  let totalWeight = new Decimal(0);
  let usdTotal = new Decimal(0);
  let eurTotal = new Decimal(0);

  rows.forEach((r, rowIdx) => {
    const originLabel = origins.find((o) => o.code === r.origin)?.label ?? r.origin;
    const subTrackings = r.pieces.map((p) => p.trackingCode).join(" | ");
    const volumeText = r.quote && r.quote.rateUnit !== "KG" ? `${r.quote.quantity} ${r.quote.unitLabel}` : "";
    const statusLabel = getPackageStatusLabel(r.status, r.origin, origins);
    const weightNum = r.weightKg ? Number(r.weightKg) : null;
    const amountNum = r.quote ? Number(r.quote.sourceTotal) : null;

    totalBultos += r.packageCount;
    if (r.weightKg) totalWeight = totalWeight.plus(new Decimal(r.weightKg));
    if (r.quote) {
      if (r.quote.rateCurrency === "EUR") eurTotal = eurTotal.plus(new Decimal(r.quote.sourceTotal));
      else usdTotal = usdTotal.plus(new Decimal(r.quote.sourceTotal));
    }

    const rowValues: Record<string, string | number | null> = {
      tracking: safeText(r.trackingCode),
      last4: lastFourTracking(r.trackingCode),
      lot: safeText(r.lotNumber ?? ""),
      clientCode: safeText(r.clientCode),
      clientName: safeText(r.clientName),
      origin: safeText(originLabel),
      shipment: SHIPMENT_LABEL[r.shipmentType],
      status: statusLabel,
      count: r.packageCount,
      weight: weightNum,
      volume: volumeText,
      dims: r.dims ?? "",
      ...(isAdmin
        ? {
            amount: amountNum,
            paymentStatus: PACKAGE_PAYMENT_LABEL[r.paymentStatus],
            paidAt: r.paidAt ?? "",
          }
        : {}),
      pieces: safeText(subTrackings),
      store: safeText(r.store ?? ""),
      description: safeText(r.description ?? ""),
      receivedAt: r.receivedAt ?? "",
    };

    const excelRow = ws.getRow(5 + rowIdx);
    excelRow.height = subTrackings.length > 28 || (r.description?.length ?? 0) > 36 ? 30 : 22;
    const zebraFill = rowIdx % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";

    cols.forEach((c, colIdx) => {
      const val = rowValues[c.key];
      const cell = excelRow.getCell(colIdx + 1);
      cell.value = val === "" ? null : val;
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebraFill } };
      cell.alignment = {
        vertical: "middle",
        horizontal: c.align ?? "left",
        wrapText: c.key === "pieces" || c.key === "description",
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      // Formatos especiales por columna
      if (c.key === "tracking" || c.key === "last4" || c.key === "clientCode") {
        cell.numFmt = "@";
        if (c.key === "last4" || c.key === "clientCode") {
          cell.font = { name: "Consolas", size: 10, bold: true, color: { argb: "FF0F172A" } };
        }
      } else if (c.key === "weight" && typeof val === "number") {
        cell.numFmt = "0.00";
      } else if (c.key === "amount" && typeof val === "number" && r.quote) {
        cell.numFmt = r.quote.rateCurrency === "EUR" ? '€#,##0.00' : '$#,##0.00';
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF065F46" } };
      } else if (c.key === "paymentStatus") {
        if (r.paymentStatus === "PAID") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF166534" } };
        } else if (r.paymentStatus === "PROOF_SENT") {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF92400E" } };
        } else {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF9F1239" } };
        }
      }

      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len + 3 > maxLengths[colIdx]) maxLengths[colIdx] = len + 3;
    });
  });

  // Fila de totales al final
  if (rows.length > 0) {
    const totalRowIdx = 5 + rows.length;
    const totalRow = ws.getRow(totalRowIdx);
    totalRow.height = 26;
    cols.forEach((c, colIdx) => {
      const cell = totalRow.getCell(colIdx + 1);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
      cell.alignment = { vertical: "middle", horizontal: c.align ?? "left" };
      cell.border = {
        top: { style: "medium", color: { argb: "FF0F172A" } },
        bottom: { style: "medium", color: { argb: "FF0F172A" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };

      if (colIdx === 0) {
        cell.value = `TOTAL (${rows.length} paquetes)`;
      } else if (c.key === "count") {
        cell.value = totalBultos;
      } else if (c.key === "weight") {
        cell.value = Number(totalWeight.toDecimalPlaces(2).toString());
        cell.numFmt = "0.00";
      } else if (c.key === "amount" && isAdmin) {
        cell.value = formatMultiCurrencyTotal(usdTotal, eurTotal);
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF065F46" } };
        if (String(cell.value).length + 3 > maxLengths[colIdx]) {
          maxLengths[colIdx] = String(cell.value).length + 3;
        }
      }
    });
  }

  // Aplicar anchos calculados con límites cómodos
  cols.forEach((c, idx) => {
    ws.getColumn(idx + 1).width = Math.min(c.maxWidth, Math.max(c.minWidth, maxLengths[idx]));
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
