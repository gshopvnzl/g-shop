// Almacenamiento dual:
// - Producción (Vercel): sube y elimina archivos en Cloudinary cuando CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET están configurados.
// - Desarrollo local: guarda en disco local (UPLOAD_DIR) si no hay credenciales de Cloudinary.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/errors";

const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

// Claves y URLs válidas tanto para disco local como para Cloudinary
export const LOCAL_KEY_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|gif|pdf)$/;
export const CLOUDINARY_KEY_RE = /^(image|raw):[a-zA-Z0-9/_-]{4,200}$/;
export const STORAGE_KEY_RE = /^(?:[a-f0-9-]{36}\.(?:jpg|png|webp|gif|pdf)|(?:image|raw):[a-zA-Z0-9/_-]{4,200})$/;
export const STORAGE_URL_RE =
  /^(?:\/api\/files\/[a-f0-9-]{36}\.(?:jpg|png|webp|gif|pdf)|https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/(?:image|raw)\/upload\/[a-zA-Z0-9/._-]+\.(?:jpg|jpeg|png|webp|gif|pdf))$/;
export const IMAGE_STORAGE_URL_RE =
  /^(?:\/api\/files\/[a-f0-9-]{36}\.(?:jpg|png|webp|gif)|https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\/[a-zA-Z0-9/._-]+\.(?:jpg|jpeg|png|webp|gif))$/;

const dir = () => path.resolve(process.env.UPLOAD_DIR ?? "./uploads");

function cloudinaryConfig() {
  const folder = (process.env.CLOUDINARY_FOLDER ?? "gshop").trim().replace(/^\/+|\/+$/g, "");
  let rawUrl = process.env.CLOUDINARY_URL?.trim();
  if (rawUrl) {
    // Limpia comillas o el prefijo "CLOUDINARY_URL=" si se pegó completo desde el dashboard de Cloudinary
    rawUrl = rawUrl.replace(/^CLOUDINARY_URL=/i, "").replace(/^["']|["']$/g, "").trim();
    const m = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?#]+)/i);
    if (m) {
      return {
        apiKey: decodeURIComponent(m[1]).trim(),
        apiSecret: decodeURIComponent(m[2]).trim(),
        cloudName: decodeURIComponent(m[3]).trim(),
        folder,
      };
    }
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret, folder };
}

function signCloudinary(params: Record<string, string>, apiSecret: string) {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(`${payload}${apiSecret}`).digest("hex");
}

/** Verifica los magic bytes reales del archivo para impedir suplantación de MIME (ej. HTML/SVG disfrazado de JPG). */
function matchesMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  switch (ext) {
    case "jpg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "png":
      return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
    case "gif":
      return buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38;
    case "webp":
      return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
    case "pdf":
      return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
}

export type StoredFile = { url: string; key: string; name: string; mime: string; size: number };

async function uploadToCloudinary(buf: Buffer, ext: string, mime: string, originalName: string): Promise<StoredFile> {
  const cfg = cloudinaryConfig()!;
  if (cfg.apiKey.includes("<") || cfg.apiSecret.includes("<") || cfg.cloudName.includes("<")) {
    throw new AppError(
      "CONFIG",
      "Tu CLOUDINARY_URL tiene placeholders (<your_api_secret>). Copia la clave real desde Cloudinary → Settings → API Keys.",
    );
  }
  const resourceType = ext === "pdf" ? "raw" : "image";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const publicId = randomUUID();
  const signParams: Record<string, string> = { folder: cfg.folder, public_id: publicId, timestamp };
  const signature = signCloudinary(signParams, cfg.apiSecret);

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type: mime }), `${publicId}.${ext}`);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", cfg.folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/upload`, {
    method: "POST",
    body: form,
  });
  const json = (await res.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; error?: { message?: string } };
  if (!res.ok || !json.secure_url || !json.public_id) {
    console.error("[cloudinary upload]", res.status, json);
    const detail = json.error?.message ? ` (${json.error.message})` : ` (HTTP ${res.status})`;
    throw new AppError("STORAGE", `No se pudo subir el archivo a Cloudinary${detail}.`);
  }
  return {
    url: json.secure_url,
    key: `${resourceType}:${json.public_id}`,
    name: originalName,
    mime,
    size: buf.length,
  };
}

export async function saveFile(file: File): Promise<StoredFile> {
  const ext = ALLOWED[file.type];
  if (!ext) throw new AppError("VALIDATION", "Formato no permitido. Usa JPG, PNG, WEBP, GIF o PDF.");
  if (file.size === 0) throw new AppError("VALIDATION", "El archivo está vacío.");
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError("VALIDATION", "El archivo supera los 8 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!matchesMagicBytes(buf, ext)) {
    throw new AppError("VALIDATION", "El contenido del archivo no coincide con el formato declarado.");
  }

  if (cloudinaryConfig()) {
    return uploadToCloudinary(buf, ext, file.type, file.name);
  }
  if (process.env.VERCEL) {
    throw new AppError("CONFIG", "Faltan las variables de Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).");
  }

  const key = `${randomUUID()}.${ext}`;
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), key), buf);
  return { url: `/api/files/${key}`, key, name: file.name, mime: file.type, size: file.size };
}

export async function removeFile(key?: string | null) {
  if (!key) return;
  if (CLOUDINARY_KEY_RE.test(key)) {
    const cfg = cloudinaryConfig();
    if (!cfg) return;
    const sep = key.indexOf(":");
    const resourceType = key.slice(0, sep);
    const publicId = key.slice(sep + 1);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signCloudinary({ public_id: publicId, timestamp }, cfg.apiSecret);
    const form = new FormData();
    form.append("public_id", publicId);
    form.append("api_key", cfg.apiKey);
    form.append("timestamp", timestamp);
    form.append("signature", signature);
    await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/destroy`, {
      method: "POST",
      body: form,
    }).catch(() => {});
    return;
  }
  if (LOCAL_KEY_RE.test(key)) {
    await unlink(path.join(dir(), key)).catch(() => {});
  }
}

export async function readStoredFile(key: string) {
  if (!LOCAL_KEY_RE.test(key)) return null;
  try {
    return await readFile(path.join(dir(), key));
  } catch {
    return null;
  }
}

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", pdf: "application/pdf",
};
