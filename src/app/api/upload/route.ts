import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/dal";
import { rateLimit } from "@/lib/rate-limit";
import { saveFile } from "@/lib/storage";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    rateLimit(`upload:${admin.id}`, 30, 60_000);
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
