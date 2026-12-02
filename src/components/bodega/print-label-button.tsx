"use client";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export type LabelDownloadData = {
  businessName: string;
  shipmentLabel: string;
  originLabel: string;
  displayCode: string;
  last4: string;
  clientName: string;
  nationalId: string | null;
  phone: string | null;
  address: string | null;
  trackingCode: string;
  packageCount: number;
  lotNumber: string | null;
  weightText: string;
  dimsText: string;
  contentText: string | null;
  pieces: { trackingCode: string; last4: string }[];
  dateText: string;
  supportPhone: string;
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function downloadLabelPng(d: LabelDownloadData) {
  const W = 800;
  const H = d.pieces.length > 0 ? 1180 + Math.min(d.pieces.length, 6) * 32 : 1120;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Fondo blanco puro
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Borde exterior de la etiqueta
  const pad = 34;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 18);
  ctx.stroke();

  const innerX = pad + 32;
  const innerW = W - (pad + 32) * 2;
  let y = pad + 44;

  // Cabecera: Marca + Envío / Origen
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 34px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText((d.businessName || "GO SHOP").toUpperCase(), innerX, y + 26);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(d.shipmentLabel.toUpperCase(), innerX + innerW, y + 6);
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 20px Consolas, monospace";
  ctx.fillText(`ORIGEN: ${d.originLabel.toUpperCase()}`, innerX + innerW, y + 32);

  y += 54;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  // Caja gigante de Código de Cliente + Últ. 4
  y += 24;
  const boxH = 136;
  ctx.fillStyle = "#f8fafc";
  drawRoundedRect(ctx, innerX, y, innerW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CÓDIGO DE CLIENTE", innerX + 24, y + 36);
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 54px Consolas, monospace";
  ctx.fillText(d.displayCode, innerX + 24, y + 102);

  // Insignia negra Últ. 4
  const badgeW = 164;
  const badgeH = 92;
  const badgeX = innerX + innerW - badgeW - 20;
  const badgeY = y + 22;
  ctx.fillStyle = "#0f172a";
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("ÚLT. 4", badgeX + badgeW / 2, badgeY + 28);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px Consolas, monospace";
  ctx.fillText(d.last4, badgeX + badgeW / 2, badgeY + 74);

  // Destinatario
  y += boxH + 34;
  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("DESTINATARIO", innerX, y);
  y += 38;
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 32px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(d.clientName, innerX, y);

  const idPhone = [d.nationalId ? `CI: ${d.nationalId}` : "", d.phone ? `Tel: ${d.phone}` : ""].filter(Boolean).join("  ·  ");
  if (idPhone) {
    y += 30;
    ctx.fillStyle = "#334155";
    ctx.font = "600 20px Consolas, monospace";
    ctx.fillText(idPhone, innerX, y);
  }
  if (d.address) {
    y += 30;
    ctx.fillStyle = "#334155";
    ctx.font = "500 20px 'Segoe UI', system-ui, sans-serif";
    const addrLines = wrapLines(ctx, d.address, innerW).slice(0, 3);
    for (const line of addrLines) {
      ctx.fillText(line, innerX, y);
      y += 28;
    }
  } else {
    y += 18;
  }

  // Línea punteada
  y += 10;
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  ctx.restore();

  // Tracking / Guía
  y += 34;
  ctx.fillStyle = "#64748b";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("TRACKING / GUÍA", innerX, y);
  y += 36;
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 28px Consolas, monospace";
  ctx.fillText(d.trackingCode, innerX, y);

  // Cuadrícula Bultos / Lote / Peso / Medidas
  y += 28;
  const gridH = 152;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, innerX, y, innerW, gridH, 12);
  ctx.stroke();

  const colMid = innerX + innerW / 2;
  const drawMetric = (x: number, my: number, label: string, val: string) => {
    ctx.fillStyle = "#64748b";
    ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(label, x, my);
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 22px Consolas, monospace";
    ctx.fillText(val, x, my + 28);
  };
  drawMetric(innerX + 20, y + 32, "BULTOS", `${d.packageCount} ${d.packageCount === 1 ? "paquete" : "paquetes"}`);
  drawMetric(colMid + 16, y + 32, "LOTE", d.lotNumber || "—");
  drawMetric(innerX + 20, y + 104, "PESO", d.weightText);
  drawMetric(colMid + 16, y + 104, "MEDIDAS", d.dimsText);

  y += gridH + 34;

  // Contenido
  if (d.contentText) {
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
    const contentLines = wrapLines(ctx, `Contenido: ${d.contentText}`, innerW).slice(0, 2);
    for (const line of contentLines) {
      ctx.fillText(line, innerX, y);
      y += 28;
    }
  }

  // Sub-paquetes
  if (d.pieces.length > 0) {
    y += 10;
    ctx.fillStyle = "#64748b";
    ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`SUB-PAQUETES INCLUIDOS (${d.pieces.length})`, innerX, y);
    y += 26;
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 18px Consolas, monospace";
    d.pieces.slice(0, 6).forEach((pc, idx) => {
      ctx.fillText(`#${idx + 1} · ${pc.trackingCode} (…${pc.last4})`, innerX, y);
      y += 28;
    });
  }

  // Pie de etiqueta
  const footY = H - pad - 34;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footY - 28);
  ctx.lineTo(innerX + innerW, footY - 28);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`Fecha: ${d.dateText}`, innerX, footY);
  ctx.textAlign = "right";
  ctx.font = "700 17px Consolas, monospace";
  ctx.fillText(d.supportPhone, innerX + innerW, footY);

  const link = document.createElement("a");
  const safeCode = d.displayCode.replace(/[^a-zA-Z0-9_-]/g, "");
  link.download = `etiqueta-${safeCode}-${d.last4}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function PrintLabelButton({ data }: { data?: LabelDownloadData }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {data ? (
        <Button type="button" variant="outline" onClick={() => downloadLabelPng(data)} className="gap-2">
          <Download className="h-4 w-4" /> Descargar etiqueta (PNG)
        </Button>
      ) : null}
      <Button type="button" onClick={() => window.print()} className="gap-2">
        <Printer className="h-4 w-4" /> Imprimir / PDF
      </Button>
    </div>
  );
}
