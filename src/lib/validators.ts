import { z } from "zod";
import { CURRENCIES } from "@/lib/constants";
import { isValidNationalId, normalizeNationalId } from "@/lib/national-id";

const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const optStr = z.preprocess(emptyToUndef, z.string().trim().max(2000).optional());
export const reqStr = (label = "Campo") => z.string({ required_error: `${label} es obligatorio` }).trim().min(1, `${label} es obligatorio`).max(500);

/** Número decimal en string (acepta coma). "" → "0". */
export const decStr = z
  .preprocess((v) => (v === undefined || v === null || v === "" ? "0" : String(v).trim().replace(",", ".")), z.string())
  .refine((s) => /^\d+(\.\d+)?$/.test(s), "Número inválido (usa solo dígitos y punto)");
export const decPos = decStr.refine((s) => Number(s) > 0, "Debe ser mayor que 0");

export const currencyEnum = z.enum(CURRENCIES);
export const feeTypeEnum = z.enum(["PERCENT", "FIXED"]);
export const orderStatusEnum = z.enum(["DRAFT", "QUOTED", "APPROVED", "PURCHASED", "IN_TRANSIT", "DELIVERED", "CANCELLED"]);
export const methodEnum = z.enum(["ZELLE", "BINANCE_PAY", "PAYPAL", "BANK_TRANSFER", "MOBILE_PAYMENT", "CASH", "OTHER"]);
export const itemStatusEnum = z.enum(["PENDING", "APPROVED", "REJECTED", "PURCHASED", "UNAVAILABLE"]);

const SAFE_STORAGE_KEY = /^(?:[a-f0-9-]{36}\.(?:jpg|png|webp|gif|pdf)|(?:image|raw):[a-zA-Z0-9/_-]{4,200})$/;
const SAFE_STORAGE_URL =
  /^(?:\/api\/files\/[a-f0-9-]{36}\.(?:jpg|png|webp|gif|pdf)|https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/(?:image|raw)\/upload\/[a-zA-Z0-9/._-]+\.(?:jpg|jpeg|png|webp|gif|pdf))$/;

const optUrl = z.preprocess(
  emptyToUndef,
  z
    .string()
    .trim()
    .max(2000)
    .url("El enlace debe empezar con http:// o https://")
    .refine((u) => /^https?:\/\//i.test(u), "El enlace debe empezar con http:// o https://")
    .optional(),
);
const optStorageUrl = z.preprocess(
  emptyToUndef,
  z.string().trim().regex(SAFE_STORAGE_URL, "URL de archivo no válida").optional(),
);
const optStorageKey = z.preprocess(
  emptyToUndef,
  z.string().trim().regex(SAFE_STORAGE_KEY, "Clave de archivo no válida").optional(),
);
const optEmail = z.preprocess(emptyToUndef, z.string().trim().toLowerCase().email("Correo inválido").optional());
const optPhone = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/\D/g, "") || undefined : v),
  z.string().min(7, "Teléfono muy corto").max(15, "Teléfono muy largo").optional(),
);
const optCurrency = z.preprocess(emptyToUndef, currencyEnum.optional());
const optDec = z.preprocess(emptyToUndef, decStr.optional());
const optDate = z.preprocess(emptyToUndef, z.coerce.date().optional());

export const clientSchema = z.object({
  firstName: reqStr("El nombre"),
  lastName: reqStr("El apellido"),
  nationalId: z.preprocess(
    emptyToUndef,
    z.string().transform(normalizeNationalId).refine(isValidNationalId, "Cédula inválida (ej: V-12345678)").optional(),
  ),
  email: optEmail,
  phone: optPhone,
  whatsapp: optPhone,
  instagram: optStr,
  addressLine1: optStr,
  addressLine2: optStr,
  city: optStr,
  state: optStr,
  country: optStr,
  postalCode: optStr,
  deliveryNotes: optStr,
  stylePreferences: optStr,
  sizeTop: optStr,
  sizeBottom: optStr,
  sizeShoe: optStr,
  internalNotes: optStr,
});

export const orderParamsSchema = z.object({
  currency: currencyEnum,
  feeType: feeTypeEnum,
  feeValue: decStr,
  shippingCost: decStr,
  taxesAmount: decStr,
  commissionsAmount: decStr,
  discountAmount: decStr,
  localCurrency: optCurrency,
  exchangeRate: optDec,
  clientNotes: optStr,
  internalNotes: optStr,
});

export const itemSchema = z.object({
  title: reqStr("El título"),
  productUrl: optUrl,
  store: optStr,
  size: optStr,
  color: optStr,
  variant: optStr,
  quantity: z.coerce.number({ invalid_type_error: "Cantidad inválida" }).int("La cantidad debe ser entera").min(1, "Cantidad mínima: 1").max(999),
  unitPrice: decStr,
  notes: optStr,
});

export const createOrderSchema = orderParamsSchema.extend({
  clientId: z.string().min(1, "Selecciona un cliente"),
  items: z.array(itemSchema).max(100),
});

export const changeStatusSchema = z.object({
  orderId: z.string().min(1),
  toStatus: orderStatusEnum,
  note: optStr,
  expectedVersion: z.number().int(),
  force: z.boolean().optional(),
});

export const trackingSchema = z.object({
  carrier: optStr,
  trackingNumber: optStr,
  trackingUrl: optUrl,
  estimatedDelivery: optDate,
});

export const paymentSchema = z.object({
  orderId: z.string().min(1),
  amount: decPos,
  currency: currencyEnum,
  exchangeRate: decStr,
  method: methodEnum,
  reference: optStr,
  paidAt: z.coerce.date({ invalid_type_error: "Fecha inválida" }),
  notes: optStr,
  receiptUrl: optStorageUrl,
  receiptKey: optStorageKey,
});

export const documentSchema = z.object({
  type: z.enum(["INVOICE", "RECEIPT", "SHIPPING_LABEL", "OTHER"]),
  name: reqStr("El nombre"),
  fileUrl: z.string().trim().regex(SAFE_STORAGE_URL, "URL de archivo no válida"),
  fileKey: z.string().trim().regex(SAFE_STORAGE_KEY, "Clave de archivo no válida"),
  fileMime: optStr,
  fileSize: z.preprocess(emptyToUndef, z.coerce.number().int().optional()),
  visibleToClient: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

export const quoteDecisionsSchema = z
  .array(z.object({ itemId: z.string().min(1), approve: z.boolean(), reason: z.string().trim().max(500).optional() }))
  .min(1, "Marca al menos un producto");

export const settingsSchema = z.object({
  businessName: z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(120)),
  tagline: optStr,
  supportPhone: optStr,
  defaultPackageOrigin: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,24}$/, "Origen no válido"),
  clientCodePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .transform((s) => s.replace(/^-+|-+$/g, "").replace(/-+/g, "-"))
    .refine((s) => /^[A-Z0-9-]{2,12}$/.test(s), "El prefijo debe tener de 2 a 12 letras, números o guiones"),
  whatsappNumber: optPhone,
  defaultCurrency: currencyEnum,
  defaultFeeType: feeTypeEnum,
  defaultFeeValue: decStr,
  depositPercent: decStr.refine((s) => Number(s) >= 0 && Number(s) <= 100, "Debe estar entre 0 y 100"),
  quoteValidDays: z.coerce.number().int().min(1).max(90),
});

export const paymentAccountSchema = z.object({
  method: methodEnum,
  currency: currencyEnum,
  label: reqStr("La etiqueta"),
  details: reqStr("Los datos de la cuenta"),
  instructions: optStr,
});

export const templateSchema = z.object({
  status: orderStatusEnum,
  body: reqStr("El mensaje").pipe(z.string().max(1000)),
});

export const formToObject = (fd: FormData) => Object.fromEntries(fd.entries());
