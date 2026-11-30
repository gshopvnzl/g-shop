import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, type SessionPayload } from "@/lib/session";

export async function createSession(user: { id: string; name: string; role: SessionPayload["role"] }) {
  const token = await signSession({ sub: user.id, role: user.role, name: user.name });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Bodega suele usar equipos compartidos: sesión más corta (12 h)
    maxAge: user.role === "WAREHOUSE" ? 60 * 60 * 12 : SESSION_MAX_AGE,
  });
}
