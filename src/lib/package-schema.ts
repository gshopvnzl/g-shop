import { z } from "zod";
import { decPos, optStr } from "@/lib/validators";
import { IMAGE_STORAGE_URL_RE, STORAGE_KEY_RE } from "@/lib/storage";

const empty = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optDate = z.preprocess(empty, z.coerce.date().optional());
const optPhotoUrl = z.preprocess(empty, z.string().trim().regex(IMAGE_STORAGE_URL_RE, "URL de foto no válida").optional());
const optPhotoKey = z.preprocess(empty, z.string().trim().regex(STORAGE_KEY_RE, "Clave de foto no válida").optional());

const trackingCode = z
  .string({ required_error: "El número de tracking es obligatorio" })
  .trim()
  .toUpperCase()
  .min(5, "El tracking es muy corto")
  .max(60)
  .regex(/^[A-Z0-9\-_]+$/, "El tracking solo admite letras, números y guiones");

const optDims = (max: number, msg: string) => z.preprocess(empty, decPos.refine((v) => Number(v) <= max, msg).optional());
const optRateCurrency = z.preprocess(empty, z.enum(["USD", "EUR"]).optional());

const packageCount = z.preprocess(
  empty,
  z.coerce
    .number({ invalid_type_error: "Indica una cantidad válida" })
    .int("La cantidad debe ser un número entero")
    .min(1, "La cantidad mínima es 1 paquete")
    .max(999, "La cantidad máxima es 999")
    .default(1),
);

const originCode = z
  .string({ required_error: "Elige el origen" })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_]{2,24}$/, "Código de origen inválido");

/**
 * Registro de paquete por bodega/admin. El cliente se indica por `clientId` O por `clientCode`.
 * Con estado inicial «Por recibir» (PRE_ALERT: el shopper ya compró, aún no llega) el peso y las
 * medidas son opcionales; en cualquier otro estado son obligatorios.
 */
export const packageSchema = z
  .object({
    clientId: z.preprocess(empty, z.string().optional()),
    clientCode: z.preprocess(empty, z.string().trim().max(20).optional()),
    trackingCode,
    carrier: optStr,
    lotNumber: z.preprocess(empty, z.string().trim().toUpperCase().max(40).optional()),
    description: optStr,
    store: optStr,
    packageCount,
    /** Origen / almacén. Si no llega, se usa el origen por defecto de Ajustes. */
    origin: z.preprocess(empty, originCode.optional()),
    /** Orden a la que se vincula el paquete (opcional): paquete independiente si falta. */
    orderId: z.preprocess(empty, z.string().min(1).optional()),
    weightKg: optDims(2000, "Peso fuera de rango"),
    volumeAmount: optDims(5000, "Volumen fuera de rango"),
    lengthCm: optDims(1000, "Largo fuera de rango"),
    widthCm: optDims(1000, "Ancho fuera de rango"),
    heightCm: optDims(1000, "Alto fuera de rango"),
    rateCurrency: optRateCurrency,
    ratePerKg: optDims(10000, "Tarifa fuera de rango"),
    rateExchangeToUsd: optDims(1000, "Tasa fuera de rango"),
    shipmentType: z.enum(["AIR", "SEA", "EXPRESS"], { required_error: "Elige el tipo de envío" }),
    initialStatus: z.enum(["PRE_ALERT", "RECEIVED_AT_WAREHOUSE", "IN_TRANSIT", "READY_FOR_PICKUP"]).default("RECEIVED_AT_WAREHOUSE"),
    estimatedArrivalDate: optDate,
    notes: optStr,
    photoUrl: optPhotoUrl,
    photoKey: optPhotoKey,
  })
  .refine((d) => d.clientId || d.clientCode, { path: ["clientCode"], message: "Indica el código del cliente" });

/** Edición de un paquete ya registrado (sin cambiar cliente ni estado). El peso y las medidas se exigen salvo en «Por recibir» (se comprueba en la acción). */
export const packageEditSchema = z.object({
  trackingCode,
  carrier: optStr,
  lotNumber: z.preprocess(empty, z.string().trim().toUpperCase().max(40).optional()),
  description: optStr,
  store: optStr,
  packageCount,
  origin: originCode,
  orderId: z.preprocess(empty, z.string().min(1).optional()),
  weightKg: optDims(2000, "Peso fuera de rango"),
  volumeAmount: optDims(5000, "Volumen fuera de rango"),
  lengthCm: optDims(1000, "Largo fuera de rango"),
  widthCm: optDims(1000, "Ancho fuera de rango"),
  heightCm: optDims(1000, "Alto fuera de rango"),
  rateCurrency: optRateCurrency,
  ratePerKg: optDims(10000, "Tarifa fuera de rango"),
  rateExchangeToUsd: optDims(1000, "Tasa fuera de rango"),
  shipmentType: z.enum(["AIR", "SEA", "EXPRESS"], { required_error: "Elige el tipo de envío" }),
  estimatedArrivalDate: optDate,
  notes: optStr,
  photoUrl: optPhotoUrl,
  photoKey: optPhotoKey,
});

/** Pre-alerta creada por el cliente desde el portal: tracking, tienda y cantidad obligatorios; peso y medidas opcionales. */
export const clientPreAlertSchema = z
  .object({
    trackingCode,
    packageCount,
    store: z.preprocess(empty, z.string().trim().max(80).optional()),
    customStore: z.preprocess(empty, z.string().trim().max(80).optional()),
    weightKg: optDims(2000, "Peso fuera de rango"),
    lengthCm: optDims(1000, "Largo fuera de rango"),
    widthCm: optDims(1000, "Ancho fuera de rango"),
    heightCm: optDims(1000, "Alto fuera de rango"),
    origin: z.preprocess(empty, originCode.optional()),
    shipmentType: z.preprocess(empty, z.enum(["AIR", "SEA", "EXPRESS"])).default("AIR"),
    description: z.preprocess(empty, z.string().trim().max(200).optional()),
  })
  .transform((d) => {
    const resolvedStore = d.store === "Otra" ? d.customStore : d.store;
    return { ...d, store: resolvedStore?.trim() || undefined };
  })
  .superRefine((d, ctx) => {
    if (!d.store || d.store.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["store"],
        message: "Indica la tienda donde compraste (ej. Shein, Amazon, AliExpress, Temu…)",
      });
    }
  });
