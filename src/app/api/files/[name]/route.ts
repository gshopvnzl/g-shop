import { readStoredFile, MIME_BY_EXT } from "@/lib/storage";

export const runtime = "nodejs";

// Los nombres son UUID aleatorios (no adivinables). Para control por-usuario en producción,
// sustituye por URLs firmadas del proveedor (Uploadthing/Cloudinary/S3).
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const data = await readStoredFile(name);
  if (!data) return new Response("No encontrado", { status: 404 });
  const ext = name.split(".").pop() ?? "";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream",
      "Content-Disposition": ext === "pdf" ? `attachment; filename="${name}"` : "inline",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
