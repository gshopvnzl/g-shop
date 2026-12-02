"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Globe, Printer } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import type { ShipmentType } from "@prisma/client";

export type LabelLang = "es" | "en";

export type PackageLabelData = {
  businessName: string;
  logoUrl: string | null;
  shipmentType: ShipmentType;
  originLabel: string;
  displayCode: string;
  last4: string;
  companyPhone: string;
  destinationCity: string;
  clientName: string;
  nationalId: string | null;
  clientPhone: string | null;
  address: string | null;
  trackingCode: string;
  packageCount: number;
  lotNumber: string | null;
  weightText: string;
  dimsText: string;
  contentTitle: string;
  pieces: { id: string; trackingCode: string; last4: string }[];
  dateText: string;
};

const COPY: Record<
  LabelLang,
  {
    shipment: Record<ShipmentType, string>;
    origin: string;
    clientCode: string;
    companyTel: string;
    last4: string;
    destinationCity: string;
    clientData: string;
    idPrefix: string;
    telPrefix: string;
    contents: string;
    boxes: string;
    boxSingular: string;
    boxPlural: string;
    lot: string;
    weight: string;
    dimensions: string;
    subPackages: string;
    date: string;
  }
> = {
  es: {
    shipment: { AIR: "Aéreo", SEA: "Marítimo", EXPRESS: "Express" },
    origin: "Origen",
    clientCode: "Código de cliente",
    companyTel: "Tel. empresa",
    last4: "Últ. 4",
    destinationCity: "Ciudad destino",
    clientData: "Datos del cliente",
    idPrefix: "CI",
    telPrefix: "Tel",
    contents: "Contenido",
    boxes: "Bultos",
    boxSingular: "paquete",
    boxPlural: "paquetes",
    lot: "Lote",
    weight: "Peso",
    dimensions: "Medidas",
    subPackages: "Sub-paquetes incluidos",
    date: "Fecha",
  },
  en: {
    shipment: { AIR: "Air Freight", SEA: "Sea Freight", EXPRESS: "Express" },
    origin: "Origin",
    clientCode: "Client Code",
    companyTel: "Company Tel",
    last4: "Last 4",
    destinationCity: "Destination City",
    clientData: "Recipient Details",
    idPrefix: "ID",
    telPrefix: "Tel",
    contents: "Contents",
    boxes: "Packages",
    boxSingular: "box",
    boxPlural: "boxes",
    lot: "Lot",
    weight: "Weight",
    dimensions: "Dimensions",
    subPackages: "Included Sub-Packages",
    date: "Date",
  },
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

function downloadLabelPng(d: PackageLabelData, lang: LabelLang) {
  const t = COPY[lang];
  const W = 800;
  const H = d.pieces.length > 0 ? 1160 + Math.min(d.pieces.length, 6) * 30 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const pad = 34;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 18);
  ctx.stroke();

  const innerX = pad + 32;
  const innerW = W - (pad + 32) * 2;
  let y = pad + 44;

  // Header
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 34px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText((d.businessName || "GO SHOP").toUpperCase(), innerX, y + 26);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.shipment[d.shipmentType].toUpperCase(), innerX + innerW, y + 6);
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 20px Consolas, monospace";
  ctx.fillText(`${t.origin.toUpperCase()}: ${d.originLabel.toUpperCase()}`, innerX + innerW, y + 32);

  y += 54;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  // Client Code + Company Phone + Last 4
  y += 24;
  const boxH = d.companyPhone ? 156 : 136;
  ctx.fillStyle = "#f8fafc";
  drawRoundedRect(ctx, innerX, y, innerW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.clientCode.toUpperCase(), innerX + 24, y + 34);
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 52px Consolas, monospace";
  ctx.fillText(d.displayCode, innerX + 24, y + 96);

  if (d.companyPhone) {
    ctx.fillStyle = "#334155";
    ctx.font = "700 19px Consolas, monospace";
    ctx.fillText(`${t.companyTel}: ${d.companyPhone}`, innerX + 24, y + 132);
  }

  const badgeW = 164;
  const badgeH = 92;
  const badgeX = innerX + innerW - badgeW - 20;
  const badgeY = y + Math.round((boxH - badgeH) / 2);
  ctx.fillStyle = "#0f172a";
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.last4.toUpperCase(), badgeX + badgeW / 2, badgeY + 28);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px Consolas, monospace";
  ctx.fillText(d.last4, badgeX + badgeW / 2, badgeY + 74);

  // Destination City
  y += boxH + 34;
  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.destinationCity.toUpperCase(), innerX, y);
  y += 40;
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 36px 'Segoe UI', system-ui, sans-serif";
  const cityLines = wrapLines(ctx, d.destinationCity.toUpperCase(), innerW).slice(0, 2);
  for (const line of cityLines) {
    ctx.fillText(line, innerX, y);
    y += 38;
  }

  // Recipient Details
  y += 6;
  ctx.fillStyle = "#64748b";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.clientData.toUpperCase(), innerX, y);
  y += 30;
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(d.clientName, innerX, y);

  const clientIdPhone = [
    d.nationalId ? `${t.idPrefix}: ${d.nationalId}` : "",
    d.clientPhone ? `${t.telPrefix}: ${d.clientPhone}` : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  if (clientIdPhone) {
    y += 26;
    ctx.fillStyle = "#334155";
    ctx.font = "600 19px Consolas, monospace";
    ctx.fillText(clientIdPhone, innerX, y);
  }

  if (d.address) {
    y += 28;
    ctx.fillStyle = "#334155";
    ctx.font = "500 19px 'Segoe UI', system-ui, sans-serif";
    const addrLines = wrapLines(ctx, d.address, innerW).slice(0, 3);
    for (const line of addrLines) {
      ctx.fillText(line, innerX, y);
      y += 26;
    }
  } else {
    y += 14;
  }

  // Dashed divider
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

  // Contents
  y += 34;
  ctx.fillStyle = "#64748b";
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(t.contents.toUpperCase(), innerX, y);
  y += 34;
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 26px 'Segoe UI', system-ui, sans-serif";
  const contentLines = wrapLines(ctx, d.contentTitle, innerW).slice(0, 2);
  for (const line of contentLines) {
    ctx.fillText(line, innerX, y);
    y += 32;
  }

  // Metrics grid
  y += 10;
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
  drawMetric(innerX + 20, y + 32, t.boxes.toUpperCase(), `${d.packageCount} ${d.packageCount === 1 ? t.boxSingular : t.boxPlural}`);
  drawMetric(colMid + 16, y + 32, t.lot.toUpperCase(), d.lotNumber || "—");
  drawMetric(innerX + 20, y + 104, t.weight.toUpperCase(), d.weightText);
  drawMetric(colMid + 16, y + 104, t.dimensions.toUpperCase(), d.dimsText);

  y += gridH + 30;

  if (d.pieces.length > 0) {
    ctx.fillStyle = "#64748b";
    ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`${t.subPackages.toUpperCase()} (${d.pieces.length})`, innerX, y);
    y += 26;
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 18px Consolas, monospace";
    d.pieces.slice(0, 6).forEach((pc, idx) => {
      ctx.fillText(`#${idx + 1} · ${pc.trackingCode} (…${pc.last4})`, innerX, y);
      y += 28;
    });
  }

  // Footer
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
  ctx.fillText(`${t.date}: ${d.dateText}`, innerX, footY);
  ctx.textAlign = "right";
  ctx.font = "700 17px Consolas, monospace";
  ctx.fillText(d.companyPhone, innerX + innerW, footY);

  const link = document.createElement("a");
  const safeCode = d.displayCode.replace(/[^a-zA-Z0-9_-]/g, "");
  link.download = `label-${safeCode}-${d.last4}-${lang}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function PackageLabelView({ data }: { data: PackageLabelData }) {
  const [lang, setLang] = useState<LabelLang>("es");
  const t = COPY[lang];

  return (
    <div className="mx-auto max-w-md space-y-4 py-4 print:m-0 print:py-0">
      {/* Barra de controles (oculta al imprimir / guardar PDF) */}
      <div className="space-y-2.5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/bodega/paquetes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Volver a paquetes
          </Link>

          {/* Selector de idioma Español / English */}
          <div className="inline-flex items-center gap-1 rounded-xl border bg-card p-1 shadow-sm" role="group" aria-label="Idioma de la etiqueta">
            <Globe className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
            <button
              type="button"
              onClick={() => setLang("es")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "es" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Español
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => downloadLabelPng(data, lang)} className="gap-2">
            <Download className="h-4 w-4" />
            {lang === "es" ? "Descargar etiqueta (PNG)" : "Download label (PNG)"}
          </Button>
          <Button type="button" onClick={() => window.print()} className="gap-2">
            <Printer className="h-4 w-4" />
            {lang === "es" ? "Imprimir / PDF" : "Print / PDF"}
          </Button>
        </div>
      </div>

      {/* Etiqueta lista para impresora térmica 4x6" o hoja carta */}
      <article className="space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-5 text-slate-950 shadow-sm print:rounded-none print:border-black print:shadow-none">
        <header className="flex items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
          <BrandLogo name={data.businessName} logoUrl={data.logoUrl} className="h-9" />
          <div className="text-right">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {t.shipment[data.shipmentType]}
            </span>
            <span className="font-mono text-xs font-bold uppercase">
              {t.origin}: {data.originLabel}
            </span>
          </div>
        </header>

        {/* Código de cliente gigante + Teléfono solo de la empresa + Últimos 4 dígitos */}
        <section className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border-2 border-slate-900 bg-slate-50 p-3.5">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {t.clientCode}
            </span>
            <span className="block font-mono text-3xl font-black leading-tight tracking-tight">
              {data.displayCode}
            </span>
            {data.companyPhone ? (
              <span className="mt-1 block font-mono text-xs font-semibold text-slate-700">
                {t.companyTel}: {data.companyPhone}
              </span>
            ) : null}
          </div>
          <div className="rounded-lg bg-slate-950 px-3 py-2 text-center text-white">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-300">
              {t.last4}
            </span>
            <span className="font-mono text-2xl font-black tracking-widest">
              {data.last4}
            </span>
          </div>
        </section>

        {/* Ciudad de destino + Datos del cliente */}
        <section className="space-y-1.5 border-b border-dashed border-slate-400 pb-3 text-sm">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t.destinationCity}</p>
            <p className="text-xl font-black uppercase leading-tight tracking-tight text-slate-950">
              {data.destinationCity}
            </p>
          </div>
          <div className="pt-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t.clientData}</p>
            <p className="text-sm font-bold leading-snug text-slate-900">{data.clientName}</p>
            {data.nationalId || data.clientPhone ? (
              <p className="font-mono text-xs text-slate-700">
                {data.nationalId ? `${t.idPrefix}: ${data.nationalId}` : ""}
                {data.nationalId && data.clientPhone ? " · " : ""}
                {data.clientPhone ? `${t.telPrefix}: ${data.clientPhone}` : ""}
              </p>
            ) : null}
            {data.address ? <p className="text-xs text-slate-700">{data.address}</p> : null}
          </div>
        </section>

        {/* Contenido (título) y detalles del paquete */}
        <section className="space-y-2.5 text-xs">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {t.contents}
            </span>
            <span className="block text-base font-extrabold leading-snug text-slate-950">
              {data.contentTitle}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-300 p-2.5">
            <div>
              <dt className="text-[10px] uppercase text-slate-500">{t.boxes}</dt>
              <dd className="font-bold">
                {data.packageCount} {data.packageCount === 1 ? t.boxSingular : t.boxPlural}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">{t.lot}</dt>
              <dd className="font-mono font-bold">{data.lotNumber ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">{t.weight}</dt>
              <dd className="font-mono font-bold">{data.weightText}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-slate-500">{t.dimensions}</dt>
              <dd className="font-mono font-bold">{data.dimsText}</dd>
            </div>
          </dl>

          {data.pieces.length > 0 ? (
            <div className="space-y-1 border-t border-dashed border-slate-400 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t.subPackages} ({data.pieces.length})
              </p>
              <ul className="space-y-0.5 font-mono text-[11px]">
                {data.pieces.map((pc, i) => (
                  <li key={pc.id}>
                    #{i + 1} · {pc.trackingCode} <strong>(…{pc.last4})</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <footer className="flex items-center justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
          <span>
            {t.date}: {data.dateText}
          </span>
          <span className="font-mono">{data.companyPhone}</span>
        </footer>
      </article>
    </div>
  );
}
