import { NextResponse } from "next/server";
import { requireRole } from "@/lib/dal";
import { ALL_ROLES } from "@/lib/roles";
import { rateLimit } from "@/lib/rate-limit";
import { saveFile } from "@/lib/storage";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let actor;
  try {
    actor = await requireRole(ALL_ROLES);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    rateLimit(`upload:${actor.id}`, actor.role === "CLIENT" ? 15 : 30, 60_000);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
    return NextResponse.json(await saveFile(file));
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[upload]", e);
    return NextResponse.json({ error: "No se pudo subir el archivo" }, { status: 500 });
  }
}
