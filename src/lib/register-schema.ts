import { z } from "zod";
import { reqStr } from "@/lib/validators";
import { isValidNationalId, normalizeNationalId } from "@/lib/national-id";

export const registerSchema = z
  .object({
    firstName: reqStr("El nombre"),
    lastName: reqStr("El apellido"),
    nationalId: z
      .string({ required_error: "La cédula es obligatoria" })
      .transform(normalizeNationalId)
      .refine(isValidNationalId, "Cédula inválida (ej: V-12345678)"),
    email: z.string({ required_error: "El correo es obligatorio" }).trim().toLowerCase().email("Correo inválido"),
    phone: z
      .string({ required_error: "El teléfono es obligatorio" })
      .transform((v) => v.replace(/\D/g, ""))
      .pipe(z.string().min(10, "Teléfono inválido (con código de área)").max(15, "Teléfono inválido")),
    address: reqStr("La dirección exacta"),
    country: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : "Venezuela"), z.string().max(60)),
    state: reqStr("El estado"),
    city: reqStr("La ciudad"),
    password: z.string({ required_error: "La contraseña es obligatoria" }).min(8, "Mínimo 8 caracteres").max(100),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas no coinciden" });

export const staffSchema = z.object({
  firstName: reqStr("El nombre"),
  lastName: reqStr("El apellido"),
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(8, "Mínimo 8 caracteres").max(100),
  warehouseOrigin: z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim().toUpperCase() : undefined),
    z.string().regex(/^[A-Z0-9_]{2,24}$/, "Bodega no válida").optional(),
  ),
});

const phoneField = z
  .string({ required_error: "El teléfono es obligatorio" })
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(z.string().min(10, "Teléfono inválido (con código de área)").max(15, "Teléfono inválido"));

/** Datos que el cliente puede editar. La cédula y el código NO se editan desde el portal. */
export const profileSchema = z.object({
  firstName: reqStr("El nombre"),
  lastName: reqStr("El apellido"),
  email: z.string({ required_error: "El correo es obligatorio" }).trim().toLowerCase().email("Correo inválido"),
  phone: phoneField,
  address: reqStr("La dirección exacta").pipe(z.string().min(8, "Escribe una dirección más detallada")),
  state: reqStr("El estado"),
  city: reqStr("La ciudad"),
  currentPassword: z.string().optional(), // solo se exige si cambia el correo
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Escribe tu contraseña actual"),
    newPassword: z.string().min(8, "Mínimo 8 caracteres").max(100),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas no coinciden" })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ["newPassword"], message: "La nueva contraseña debe ser distinta" });

export const forgotPasswordSchema = z.object({
  email: z.string({ required_error: "El correo es obligatorio" }).trim().toLowerCase().email("Correo inválido"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string({ required_error: "Enlace inválido" }).trim().min(16, "Enlace inválido o vencido").max(200, "Enlace inválido o vencido"),
    newPassword: z.string({ required_error: "La contraseña es obligatoria" }).min(8, "Mínimo 8 caracteres").max(100),
    confirmPassword: z.string({ required_error: "Confirma tu contraseña" }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas no coinciden" });
