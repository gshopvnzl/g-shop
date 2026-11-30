import { AppError } from "@/lib/errors";

// Limitador en memoria (suficiente para 1 instancia / desarrollo).
// En producción con varias instancias usa Redis (p. ej. Upstash Ratelimit).
const hits = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit = 10, windowMs = 60_000) {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
  } else {
    entry.count += 1;
    if (entry.count > limit) {
      throw new AppError("RATE_LIMIT", "Demasiados intentos. Espera un minuto e inténtalo de nuevo.");
    }
  }
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}
