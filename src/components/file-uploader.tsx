"use client";
import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type UploadedFile = { url: string; key: string; name: string; mime: string; size: number };

type Props = {
  /** Si se indica, renderiza inputs ocultos `${name}Url`, `${name}Key`, `${name}Name`, `${name}Mime`, `${name}Size`. */
  name?: string;
  accept?: string;
  label?: string;
  onUploaded?: (f: UploadedFile) => void | Promise<void>;
};

export function FileUploader({ name, accept = "image/jpeg,image/png,image/webp,image/gif,application/pdf", label = "Subir archivo", onUploaded }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<UploadedFile | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo subir");
      setFile(data);
      await onUploaded?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <input ref={input} type="file" accept={accept} className="sr-only" onChange={onChange} tabIndex={-1} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
          {file && name ? "Cambiar archivo" : label}
        </Button>
        {file && name ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
            {file.name}
            <button type="button" aria-label="Quitar archivo" onClick={() => setFile(null)}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ) : null}
      </div>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      {name && file ? (
        <>
          <input type="hidden" name={`${name}Url`} value={file.url} />
          <input type="hidden" name={`${name}Key`} value={file.key} />
          <input type="hidden" name={`${name}Name`} value={file.name} />
          <input type="hidden" name={`${name}Mime`} value={file.mime} />
          <input type="hidden" name={`${name}Size`} value={String(file.size)} />
        </>
      ) : null}
    </div>
  );
}
