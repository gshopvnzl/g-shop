"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, ExternalLink, Loader2, PackagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { addPackagePiece, deletePackagePiece, updatePackagePiece } from "@/actions/warehouse";
import type { PackagePieceItem, PackageRow } from "@/components/bodega/package-row";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { lastFourTracking } from "@/lib/package-labels";

type UploadedImg = { url: string; fileKey: string };

export function PackagePiecesButton({
  row,
  onChanged,
  compact = false,
}: {
  row: PackageRow;
  onChanged?: (message: string) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [pieces, setPieces] = useState<PackagePieceItem[]>(row.pieces);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [trackingCode, setTrackingCode] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<UploadedImg[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [okBanner, setOkBanner] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<{ url: string; tracking: string } | null>(null);

  useEffect(() => {
    setPieces(row.pieces);
  }, [row.pieces]);

  function resetForm() {
    setEditingId(null);
    setTrackingCode("");
    setDescription("");
    setImages([]);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function startEdit(piece: PackagePieceItem) {
    setEditingId(piece.id);
    setTrackingCode(piece.trackingCode);
    setDescription(piece.description ?? "");
    setImages(piece.images.map((i) => ({ url: i.url, fileKey: i.fileKey })));
    setError(null);
    setOkBanner(null);
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setOkBanner(null);

    const remaining = 10 - images.length;
    if (remaining <= 0) {
      setError("Máximo 10 imágenes por paquete.");
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    try {
      const uploaded: UploadedImg[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const json = (await res.json().catch(() => ({}))) as { url?: string; key?: string; error?: string };
        if (!res.ok || !json.url || !json.key) {
          setError(json.error ?? "No se pudo subir una de las imágenes.");
          break;
        }
        uploaded.push({ url: json.url, fileKey: json.key });
      }
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded]);
      }
    } catch {
      setError("Error de conexión al subir las imágenes.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOkBanner(null);

    const cleanTracking = trackingCode.trim().toUpperCase();
    if (cleanTracking.length < 2) {
      setError("Escribe el tracking del paquete.");
      return;
    }
    if (images.length === 0) {
      setError("Adjunta al menos una imagen del paquete.");
      return;
    }

    startTransition(async () => {
      if (editingId) {
        const res = await updatePackagePiece(editingId, {
          trackingCode: cleanTracking,
          description: description.trim() || undefined,
          images,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setPieces((prev) => prev.map((p) => (p.id === editingId ? res.piece : p)));
        resetForm();
        setOkBanner(`Paquete ${res.piece.trackingCode} actualizado.`);
        onChanged?.(`Se actualizó el paquete ${res.piece.trackingCode}.`);
        router.refresh();
      } else {
        const res = await addPackagePiece(row.id, {
          trackingCode: cleanTracking,
          description: description.trim() || undefined,
          images,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setPieces((prev) => [...prev, res.piece]);
        resetForm();
        setOkBanner(`Paquete ${res.piece.trackingCode} guardado. Puedes subir otro abajo o cerrar la ventana.`);
        onChanged?.(`Se agregó el paquete ${res.piece.trackingCode} con ${res.piece.images.length} foto(s).`);
        router.refresh();
      }
    });
  }

  function handleDelete(piece: PackagePieceItem) {
    if (!window.confirm(`¿Eliminar el paquete ${piece.trackingCode} y sus fotos?`)) return;
    setError(null);
    setOkBanner(null);
    startTransition(async () => {
      const res = await deletePackagePiece(piece.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPieces((prev) => prev.filter((p) => p.id !== piece.id));
      if (editingId === piece.id) resetForm();
      onChanged?.(`Se eliminó el paquete ${piece.trackingCode}.`);
      router.refresh();
    });
  }

  const liveLast4 = trackingCode.trim() ? lastFourTracking(trackingCode) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOkBanner(null);
          setOpen(true);
        }}
        title="Subir paquetes adicionales y fotos"
        className={
          compact
            ? "inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-brand/40 bg-accent/60 px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            : "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-brand/40 bg-accent/60 px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
        }
      >
        <PackagePlus className="h-3.5 w-3.5 text-brand-strong" />
        <span>{compact ? "Subir" : "Subir paquete"}</span>
        {pieces.length > 0 ? (
          <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-primary-foreground">
            {pieces.length}
          </span>
        ) : null}
      </button>

      <Modal
        open={open}
        onClose={() => {
          setPreviewImg(null);
          setOpen(false);
        }}
        title={`Paquetes de ${row.clientName}`}
        description={`${row.clientCode} · Guía principal: ${row.trackingCode} (…${lastFourTracking(row.trackingCode)})`}
      >
        <div className="space-y-5">
          {/* Visor ampliado rápido dentro de la misma ventana */}
          {previewImg ? (
            <div className="space-y-2 rounded-xl border bg-slate-950 p-3 text-white">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono">
                  Tracking: <strong>{previewImg.tracking}</strong> · Últ. 4: <strong>{lastFourTracking(previewImg.tracking)}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewImg.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-1 hover:bg-white/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Abrir original
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewImg(null)}
                    className="rounded bg-white/15 px-2 py-1 hover:bg-white/25"
                  >
                    Cerrar vista
                  </button>
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewImg.url} alt={`Foto ${previewImg.tracking}`} className="max-h-80 w-full rounded-lg object-contain" />
            </div>
          ) : null}

          {/* Lista de todos los paquetes ya subidos */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Paquetes cargados ({pieces.length})
              </h3>
              {row.photoUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewImg({ url: row.photoUrl!, tracking: row.trackingCode })}
                  className="text-xs font-medium text-brand-strong hover:underline"
                >
                  Ver foto principal (…{lastFourTracking(row.trackingCode)})
                </button>
              ) : null}
            </div>

            {pieces.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                Aún no has cargado paquetes individuales aquí. Usa el formulario de abajo para subir 1 o más paquetes con su tracking y sus fotos.
              </p>
            ) : (
              <ul className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {pieces.map((p, idx) => {
                  const last4 = lastFourTracking(p.trackingCode);
                  const isEditingThis = editingId === p.id;
                  return (
                    <li
                      key={p.id}
                      className={`space-y-2.5 rounded-xl border p-3.5 transition-colors ${
                        isEditingThis ? "border-brand bg-accent/30" : "bg-background"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                              #{idx + 1}
                            </span>
                            <span className="font-mono text-xs font-semibold break-all">{p.trackingCode}</span>
                            <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground">
                              Últ. 4: {last4}
                            </span>
                          </div>
                          {p.description ? <p className="text-xs text-muted-foreground">{p.description}</p> : null}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => startEdit(p)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border bg-card px-2 text-xs font-medium hover:bg-muted"
                          >
                            <Pencil className="h-3 w-3" /> Editar
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => handleDelete(p)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-destructive/30 bg-card px-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3 w-3" /> Quitar
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {p.images.map((img, i) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => setPreviewImg({ url: img.url, tracking: p.trackingCode })}
                            title="Ver imagen en grande"
                            className="group relative h-16 w-16 overflow-hidden rounded-lg border bg-muted shadow-sm"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.url}
                              alt={`Paquete ${last4} foto ${i + 1}`}
                              className="h-full w-full object-cover transition-transform group-hover:scale-105"
                            />
                            <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 font-mono text-[9px] font-bold text-white">
                              …{last4}
                            </span>
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Formulario para agregar (o editar) un paquete con tracking + imágenes */}
          <form onSubmit={handleSave} className="space-y-3.5 rounded-xl border bg-muted/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Plus className="h-4 w-4 text-brand-strong" />
                {editingId ? "Editar paquete seleccionado" : "Subir paquete (puedes cargar todos los que tenga el cliente)"}
              </h3>
              {editingId ? (
                <button type="button" onClick={resetForm} className="text-xs text-muted-foreground hover:text-foreground">
                  Cancelar edición
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTrackingCode(row.trackingCode)}
                  className="text-xs font-medium text-brand-strong hover:underline"
                >
                  Usar guía {row.trackingCode}
                </button>
              )}
            </div>

            {okBanner ? (
              <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{okBanner}</span>
              </p>
            ) : null}

            {error ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Tracking del paquete"
                hint={liveLast4 ? `El cliente verá Últ. 4: ${liveLast4}` : "Número de guía de este paquete."}
              >
                <Input
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value.toUpperCase())}
                  placeholder="Ej: TBA123456789"
                  required
                  maxLength={80}
                  className="font-mono uppercase"
                />
              </Field>

              <Field label="Referencia / contenido (opcional)" hint="Ej: Bolsa Shein #2, Zapatos…">
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej: Paquete 2 - Ropa"
                  maxLength={160}
                />
              </Field>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium">
                  Imágenes del paquete ({images.length}/10)
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploading || pending || images.length >= 10}
                  onClick={() => fileRef.current?.click()}
                  className="h-9 text-xs"
                >
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  {uploading ? "Subiendo fotos…" : images.length > 0 ? "Añadir más fotos" : "Seleccionar foto(s)"}
                </Button>
              </div>

              {images.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {images.map((img, idx) => (
                    <div key={img.fileKey} className="relative h-16 w-16 overflow-hidden rounded-lg border bg-card shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={`Vista previa ${idx + 1}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label="Quitar imagen"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-0.5 top-0.5 rounded-full bg-black/75 p-0.5 text-white hover:bg-black"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Puedes elegir una o varias fotos a la vez (JPG, PNG, WEBP o GIF, máx. 8 MB c/u).
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="submit" disabled={uploading || pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
                {editingId ? "Guardar cambios del paquete" : "Guardar y agregar paquete"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
