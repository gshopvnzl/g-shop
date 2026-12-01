import type { PackageStatus, ShipmentType } from "@prisma/client";
import type { DeliveryMethod, DeliveryRequestStatus, PackageOrigin, PackagePaymentStatus } from "@/lib/constants";
import type { PackageQuote } from "@/lib/package-pricing";

export type PackagePieceItem = {
  id: string;
  trackingCode: string;
  description: string | null;
  images: { id: string; url: string; fileKey: string }[];
};

/** Fila serializable (solo strings) que viaja del servidor a la tabla/edición de paquetes. */
export type PackageRow = {
  id: string;
  clientId: string;
  trackingCode: string;
  lotNumber: string | null;
  description: string | null;
  store: string | null;
  packageCount: number;
  photoUrl: string | null;
  photoKey: string | null;
  pieces: PackagePieceItem[];
  carrier: string | null;
  clientCode: string;
  clientNumber?: number | null;
  clientName: string;
  status: PackageStatus;
  origin: PackageOrigin;
  shipmentType: ShipmentType;
  weightKg: string | null;
  volumeAmount: string | null;
  lengthCm: string | null;
  widthCm: string | null;
  heightCm: string | null;
  dims: string | null;
  rateUnit: string | null;
  rateCurrency: string | null;
  ratePerKg: string | null;
  rateExchangeToUsd: string | null;
  quote: PackageQuote | null;
  paymentStatus: PackagePaymentStatus;
  paymentProofUrl: string | null;
  paymentProofNote: string | null;
  paidAt: string | null;
  deliveryMethod: DeliveryMethod | null;
  deliveryStatus: DeliveryRequestStatus | null;
  deliveryAgency: string | null;
  deliveryAddress: string | null;
  deliveryNotes: string | null;
  deliveryRequestedAt: string | null;
  estimatedArrival: string | null; // para mostrar
  estimatedArrivalISO: string; // yyyy-mm-dd para el formulario
  receivedAt: string | null;
  notes: string | null;
  orderId: string | null;
  orderNumber: number | null;
  notifyUrl: string | null; // enlace wa.me para avisar «ya puede retirar»
};
