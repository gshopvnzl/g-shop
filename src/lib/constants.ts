import type { OrderStatus, ItemStatus, PaymentMethod, DocumentType, PackageStatus, ShipmentType } from "@prisma/client";

/** Código de origen de paquete (dinámico: USA, CHINA, COLOMBIA, OTHER o cualquier país creado en Ajustes). */
export type PackageOrigin = string;

export type OriginColorKey = "sky" | "rose" | "amber" | "emerald" | "violet" | "indigo" | "slate";

export type OriginOption = {
  code: string;
  label: string;
  shortLabel: string;
  receivedText: string;
  clientPrefix?: string | null;
  rateUnit?: string;
  rateCurrency?: string;
  ratePerKg?: string | null;
  usdExchangeRate?: string;
  color: string;
};

export const STATUS_ORDER: OrderStatus[] = [
  "DRAFT", "QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED", "CANCELLED",
];
export const STATUS_FLOW: OrderStatus[] = ["DRAFT", "QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"];
export const PORTAL_FLOW: OrderStatus[] = ["QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  DRAFT: "Borrador",
  QUOTED: "Cotizado",
  APPROVED: "Aprobado",
  PURCHASED: "Comprado",
  IN_TRANSIT: "En tránsito",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

export const STATUS_STYLE: Record<OrderStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  QUOTED: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  PURCHASED: "bg-violet-50 text-violet-800 border-violet-200",
  IN_TRANSIT: "bg-indigo-50 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
};

export const STATUS_DOT: Record<OrderStatus, string> = {
  DRAFT: "bg-slate-400",
  QUOTED: "bg-amber-500",
  APPROVED: "bg-sky-500",
  PURCHASED: "bg-violet-500",
  IN_TRANSIT: "bg-indigo-500",
  DELIVERED: "bg-emerald-500",
  CANCELLED: "bg-rose-500",
};

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
  PURCHASED: "Comprado",
  UNAVAILABLE: "Sin stock",
};

export const ITEM_STATUS_STYLE: Record<ItemStatus, string> = {
  PENDING: "bg-slate-100 text-slate-700 border-slate-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
  PURCHASED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  UNAVAILABLE: "bg-orange-50 text-orange-800 border-orange-200",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  ZELLE: "Zelle",
  BINANCE_PAY: "Binance Pay",
  PAYPAL: "PayPal",
  BANK_TRANSFER: "Transferencia bancaria",
  MOBILE_PAYMENT: "Pago móvil",
  CASH: "Efectivo",
  OTHER: "Otro",
};
export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[];

export const DOC_TYPE_LABEL: Record<DocumentType, string> = {
  INVOICE: "Factura",
  RECEIPT: "Recibo",
  SHIPPING_LABEL: "Guía de envío",
  OTHER: "Otro",
};

export const CURRENCIES = ["USD", "EUR", "VES", "COP", "MXN", "ARS", "PEN", "CLP", "BRL"] as const;

export const DEFAULT_TEMPLATES: Record<OrderStatus, string> = {
  DRAFT: "Hola {nombre}, estamos preparando tu orden #{numero}. Te avisamos pronto. Detalles: {link}",
  QUOTED: "Hola {nombre}, tu cotización de la orden #{numero} está lista. Revísala y apruébala aquí: {link}",
  APPROVED: "Hola {nombre}, tu orden #{numero} ha cambiado al estado: {estado}. Puedes revisar los detalles aquí: {link}",
  PURCHASED: "Hola {nombre}, ya compramos tus productos de la orden #{numero}. Mira las fotos aquí: {link}",
  IN_TRANSIT: "Hola {nombre}, tu orden #{numero} va en camino ({estado}). Sigue el envío aquí: {link}",
  DELIVERED: "Hola {nombre}, tu orden #{numero} fue entregada. ¡Gracias por confiar en nosotros! {link}",
  CANCELLED: "Hola {nombre}, tu orden #{numero} fue cancelada. Detalles: {link}",
};

export const PACKAGE_STATUS_LABEL: Record<PackageStatus, string> = {
  PRE_ALERT: "Por recibir", // compra hecha por el shopper, aún no llega a bodega
  RECEIVED_AT_WAREHOUSE: "En aduana / Origen", // etiqueta NEUTRA (filtros y contadores); por paquete usa getPackageStatusLabel
  IN_TRANSIT: "En tránsito",
  READY_FOR_PICKUP: "En Venezuela / Destino",
  DELIVERED: "Entregado",
};

export const PACKAGE_STATUS_STYLE: Record<PackageStatus, string> = {
  PRE_ALERT: "bg-sky-50 text-sky-800 border-sky-200",
  RECEIVED_AT_WAREHOUSE: "bg-slate-100 text-slate-700 border-slate-200",
  IN_TRANSIT: "bg-indigo-50 text-indigo-800 border-indigo-200",
  READY_FOR_PICKUP: "bg-amber-50 text-amber-800 border-amber-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export type PackagePaymentStatus = "UNPAID" | "PROOF_SENT" | "PAID";

export const PACKAGE_PAYMENT_LABEL: Record<PackagePaymentStatus, string> = {
  UNPAID: "Por pagar",
  PROOF_SENT: "Comprobante en revisión",
  PAID: "Pagado",
};

export const PACKAGE_PAYMENT_STYLE: Record<PackagePaymentStatus, string> = {
  UNPAID: "bg-amber-50 text-amber-800 border-amber-200",
  PROOF_SENT: "bg-sky-50 text-sky-800 border-sky-200",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export const SHIPMENT_LABEL: Record<ShipmentType, string> = {
  AIR: "Aéreo",
  SEA: "Marítimo",
  EXPRESS: "Expreso",
};

export const VE_STATES = [
  "Amazonas", "Anzoátegui", "Apure", "Aragua", "Barinas", "Bolívar", "Carabobo", "Cojedes", "Delta Amacuro",
  "Distrito Capital", "Falcón", "Guárico", "La Guaira", "Lara", "Mérida", "Miranda", "Monagas", "Nueva Esparta",
  "Portuguesa", "Sucre", "Táchira", "Trujillo", "Yaracuy", "Zulia",
] as const;

export const ORIGIN_COLOR_STYLES: Record<OriginColorKey, { label: string; cls: string }> = {
  sky: { label: "Azul cielo", cls: "border-sky-200 bg-sky-50 text-sky-800" },
  rose: { label: "Rojo suave", cls: "border-rose-200 bg-rose-50 text-rose-800" },
  amber: { label: "Ámbar", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  emerald: { label: "Verde", cls: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  violet: { label: "Violeta", cls: "border-violet-200 bg-violet-50 text-violet-800" },
  indigo: { label: "Índigo", cls: "border-indigo-200 bg-indigo-50 text-indigo-800" },
  slate: { label: "Gris neutro", cls: "border-slate-200 bg-slate-50 text-slate-700" },
};

export const DEFAULT_ORIGINS: OriginOption[] = [
  { code: "USA", label: "Estados Unidos", shortLabel: "USA", receivedText: "En bodega / Aduana USA", clientPrefix: "GS-US", rateUnit: "CUFT", rateCurrency: "USD", ratePerKg: null, usdExchangeRate: "1", color: "sky" },
  { code: "CHINA", label: "China", shortLabel: "China", receivedText: "En aduana / China", clientPrefix: "GS-CN", rateUnit: "CBM", rateCurrency: "USD", ratePerKg: null, usdExchangeRate: "1", color: "rose" },
  { code: "COLOMBIA", label: "Colombia", shortLabel: "Colombia", receivedText: "En bodega / Colombia", clientPrefix: "GS-CO", rateUnit: "KG", rateCurrency: "EUR", ratePerKg: null, usdExchangeRate: "1.08", color: "amber" },
  { code: "OTHER", label: "Otro", shortLabel: "Otro", receivedText: "En bodega / Aduana origen", clientPrefix: null, rateUnit: "KG", rateCurrency: "USD", ratePerKg: null, usdExchangeRate: "1", color: "slate" },
];

export const PACKAGE_ORIGINS: PackageOrigin[] = DEFAULT_ORIGINS.map((o) => o.code);
export const PACKAGE_ORIGIN_LABEL: Record<string, string> = Object.fromEntries(DEFAULT_ORIGINS.map((o) => [o.code, o.label]));
export const PACKAGE_ORIGIN_SHORT: Record<string, string> = Object.fromEntries(DEFAULT_ORIGINS.map((o) => [o.code, o.shortLabel]));
export const PACKAGE_ORIGIN_STYLE: Record<string, string> = Object.fromEntries(
  DEFAULT_ORIGINS.map((o) => [o.code, ORIGIN_COLOR_STYLES[o.color as OriginColorKey]?.cls ?? ORIGIN_COLOR_STYLES.slate.cls]),
);

export function getOriginStyle(code: string, origins?: OriginOption[]): string {
  const match = origins?.find((o) => o.code === code);
  if (match) return ORIGIN_COLOR_STYLES[match.color as OriginColorKey]?.cls ?? ORIGIN_COLOR_STYLES.slate.cls;
  return PACKAGE_ORIGIN_STYLE[code] ?? ORIGIN_COLOR_STYLES.slate.cls;
}

export function getOriginShort(code: string, origins?: OriginOption[]): string {
  const match = origins?.find((o) => o.code === code);
  if (match) return match.shortLabel;
  if (PACKAGE_ORIGIN_SHORT[code]) return PACKAGE_ORIGIN_SHORT[code];
  return code
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const PRE_ALERT_STORES = ["Shein", "Amazon", "AliExpress", "Temu", "eBay", "Walmart"] as const;

export type DeliveryMethod = "PICKUP" | "DELIVERY" | "NATIONAL_SHIPPING";
export type DeliveryRequestStatus = "REQUESTED" | "CONFIRMED" | "COMPLETED";

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = {
  PICKUP: "Retiro en almacén",
  DELIVERY: "Delivery en destino",
  NATIONAL_SHIPPING: "Envío nacional",
};

export const DELIVERY_METHOD_STYLE: Record<DeliveryMethod, string> = {
  PICKUP: "border-sky-200 bg-sky-50 text-sky-800",
  DELIVERY: "border-violet-200 bg-violet-50 text-violet-800",
  NATIONAL_SHIPPING: "border-amber-200 bg-amber-50 text-amber-800",
};

export const DELIVERY_STATUS_LABEL: Record<DeliveryRequestStatus, string> = {
  REQUESTED: "Por coordinar",
  CONFIRMED: "Confirmado / programado",
  COMPLETED: "Despachado / entregado",
};

export const DELIVERY_STATUS_STYLE: Record<DeliveryRequestStatus, string> = {
  REQUESTED: "border-amber-300 bg-amber-50 text-amber-900",
  CONFIRMED: "border-blue-200 bg-blue-50 text-blue-800",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export const NATIONAL_CARRIERS = ["MRW", "Zoom", "Tealca", "Domesa", "Liberty Express", "Otro"] as const;
