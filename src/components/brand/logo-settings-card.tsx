"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, RotateCcw } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Toast, type ToastMessage } from "@/components/ui/toast";
import { resetBrandLogo, saveBrandLogo } from "@/actions/settings";

function LogoSlot({
  variant,
  title,
  hint,
  businessName,
  logoUrl,
  logoDarkUrl,
  hasCustom,
  onToast,
}: {
  variant: "light" | "dark";
  title: string;
  hint: string;
  businessName: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  hasCustom: boolean;
  onToast: (t: ToastMessage) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pendingReset, startReset] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      setError("Usa una imagen PNG, JPG, WEBP o GIF (recomendado PNG transparente).");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await up.json();
      if (!up.ok) throw new Error(data.error ?? "No se pudo subir la imagen.");

      const saved = await saveBrandLogo({ variant, url: data.url });
      if (!saved.ok) throw new Error(saved.error);

      onToast({
        title: "Logo actualizado",
        description: variant === "light" ? "El nuevo logo ya se muestra en toda la app." : "El logo para fondos oscuros ya está activo.",
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el logo.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleReset() {
    setError(null);
    startReset(async () => {
      const res = await resetBrandLogo(variant);
      if (!res.ok) return setError(res.error);
      onToast({ title: "Logo restaurado", description: "Volviste al logo original por defecto." });
      router.refresh();
    });
  }

  const isDark = variant === "dark";

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border bg-background p-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>

      <div
        className={
          isDark
            ? "flex h-24 items-center justify-center rounded-xl border border-primary/20 bg-primary p-4"
            : "flex h-24 items-center justify-center rounded-xl border border-dashed bg-card p-4"
        }
      >
        <BrandLogo
          name={businessName}
          onDark={isDark}
          logoUrl={logoUrl}
          logoDarkUrl={logoDarkUrl}
          className="max-h-14"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy || pendingReset}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {hasCustom ? "Cambiar imagen" : "Subir logo"}
        </Button>
        {hasCustom ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || pendingReset}
            onClick={handleReset}
            className="text-muted-foreground hover:text-foreground"
          >
            {pendingReset ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Restaurar original
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Tarjeta en Ajustes para cambiar el logo de la marca (fondos claros y oscuros). */
export function LogoSettingsCard({
  businessName,
  logoUrl,
  logoDarkUrl,
}: {
  businessName: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
}) {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  return (
    <>
      <Card data-tour="set-logo">
        <CardHeader>
          <CardTitle>Logo de la marca</CardTitle>
          <CardDescription>
            Sube tu propio logo en PNG (con fondo transparente), JPG o WEBP. Se actualiza al instante en el portal del cliente, bodega, login y panel admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <LogoSlot
              variant="light"
              title="Logo principal (fondos claros)"
              hint="Usado en el menú lateral, barra del portal, bodega y seguimiento."
              businessName={businessName}
              logoUrl={logoUrl}
              logoDarkUrl={logoDarkUrl}
              hasCustom={!!logoUrl}
              onToast={setToast}
            />
            <LogoSlot
              variant="dark"
              title="Logo para fondos oscuros (opcional)"
              hint="Usado en el panel oscuro de Login y Registro. Si no subes uno, se usa el principal."
              businessName={businessName}
              logoUrl={logoUrl}
              logoDarkUrl={logoDarkUrl}
              hasCustom={!!logoDarkUrl}
              onToast={setToast}
            />
          </div>
        </CardContent>
      </Card>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
