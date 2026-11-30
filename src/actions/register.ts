"use server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, safe } from "@/lib/errors";
import { getClientIp } from "@/lib/dal";
import { rateLimit } from "@/lib/rate-limit";
import { createSession } from "@/lib/auth-session";
import { nextClientCode } from "@/lib/client-code";
import { formToObject } from "@/lib/validators";
import { registerSchema } from "@/lib/register-schema";
import { audit } from "@/services/audit.service";

/** Registro público del cliente. Asigna automáticamente su Código de Cliente (ej. GS-1042). */
export async function registerClient(formData: FormData) {
  return safe(async () => {
    rateLimit(`register:${await getClientIp()}`, 5, 10 * 60_000);
    const d = registerSchema.parse(formToObject(formData));
    const passwordHash = await bcrypt.hash(d.password, 12);

    try {
      const user = await prisma.$transaction(async (tx) => {
        const { clientNumber, clientCode } = await nextClientCode(tx, d.country);
        const created = await tx.user.create({
          data: {
            firstName: d.firstName,
            lastName: d.lastName,
            name: `${d.firstName} ${d.lastName}`,
            email: d.email,
            phone: d.phone,
            passwordHash,
            role: "CLIENT", // NUNCA se lee de la entrada del usuario
            profile: {
              create: {
                clientNumber,
                clientCode,
                nationalId: d.nationalId,
                addressLine1: d.address,
                state: d.state,
                city: d.city,
                country: d.country,
                whatsapp: d.phone,
              },
            },
          },
        });
        await audit(tx, { actorType: "SYSTEM", action: "client.registered", entity: "User", entityId: created.id, after: { clientCode } });
        return created;
      });
      await createSession({ id: user.id, name: user.name, role: "CLIENT" });
      return { redirectTo: "/portal?bienvenida=1" };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        // Mensaje genérico: no revela si falló el correo o la cédula
        throw new AppError("DUPLICATE", "No pudimos crear la cuenta. Si ya te registraste, inicia sesión.");
      }
      throw e;
    }
  });
}
