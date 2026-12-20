import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { ROLE_HOME, ROUTE_ACCESS } from "@/lib/roles";

// Filtro grueso y rápido (Next.js 16 proxy.ts). La autorización real está en lib/dal.ts (requireRole/requireAdmin)
// y se repite en CADA Server Action y ruta API.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  const rule = ROUTE_ACCESS.find((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/"));
  if (rule) {
    if (!session) {
      const url = new URL("/login", req.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    if (!rule.roles.includes(session.role)) {
      // Autenticado pero en zona ajena: lo devolvemos a SU zona sin revelar nada de la otra
      return NextResponse.redirect(new URL(ROLE_HOME[session.role], req.url));
    }
  }
  if (
    (pathname === "/login" || pathname === "/registro" || pathname === "/recuperar" || pathname.startsWith("/recuperar/")) &&
    session
  ) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role], req.url));
  }
  return NextResponse.next();
}

// /o/[token], /cotizar y /api/* se validan en su propia capa.
export const config = {
  matcher: ["/admin/:path*", "/bodega/:path*", "/portal/:path*", "/login", "/registro", "/recuperar", "/recuperar/:path*"],
};
