import { ZodError } from "zod";

export class AppError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "AppError";
  }
}

export type ActionResult<T extends object = {}> = ({ ok: true } & T) | { ok: false; error: string };

function isNextControlFlow(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    "digest" in e &&
    typeof (e as { digest: unknown }).digest === "string" &&
    (e as { digest: string }).digest.startsWith("NEXT_")
  );
}

/** Envuelve una Server Action: convierte errores de negocio/validación en { ok:false, error }. */
export async function safe<T extends object = {}>(fn: () => Promise<T | void>): Promise<ActionResult<T>> {
  try {
    const r = await fn();
    return { ok: true, ...((r ?? {}) as T) } as ActionResult<T>;
  } catch (e) {
    if (isNextControlFlow(e)) throw e; // redirect(), notFound()…
    if (e instanceof AppError) return { ok: false, error: e.message };
    if (e instanceof ZodError) {
      const i = e.issues[0];
      const field = i?.path?.length ? `${i.path.join(".")}: ` : "";
      return { ok: false, error: `${field}${i?.message ?? "Datos inválidos"}` };
    }
    console.error("[action error]", e);
    return { ok: false, error: "Ocurrió un error inesperado. Inténtalo de nuevo." };
  }
}
