"use client";
import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Selector de foto del paquete: sube a Cloudinary (o disco local) y envía photoUrl + photoKey en el formulario. */
export function PackagePhotoField({
  initialUrl,
  initialKey,
}: {
  initialUrl?: string | null;
  initialKey?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [key, setKey] = useState(initialKey ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("Solo imágenes JPG, PNG, WEBP o GIF.");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo subir la foto.");
      setUrl(data.url);
      setKey(data.key);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al subir la foto.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-input bg-background/60 p-3.5 sm:col-span-2">
      <input type="hidden" name="photoUrl" value={url} />
      <input type="hidden" name="photoKey" value={key} />
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="shrink-0 overflow-hidden rounded-lg border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="Foto del paquete" className="h-16 w-16 object-cover" />
            </a>
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Camera className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium">Foto del paquete (opcional)</p>
            <p className="text-xs text-muted-foreground">
              El cliente verá esta foto junto a los últimos 4 dígitos del tracking para identificar su paquete.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {url ? "Cambiar foto" : "Adjuntar foto"}
          </Button>
          {url ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setUrl("");
                setKey("");
                setError(null);
              }}
              className="text-destructive hover:text-destructive"
              aria-label="Quitar foto"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
