"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, Upload } from "lucide-react";
import { submitPackagePaymentProof } from "@/actions/client-portal";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import type { PaymentMethod } from "@prisma/client";

export type PortalPaymentAccount = {
  id: string;
  label: string;
  method: PaymentMethod;
  currency: string;
  details: Record<string, string>;
  instructions: string | null;
};

export function PortalPaymentProofButton({
  packageIds,
  totalLabel,
  accounts,
}: {
  packageIds: string[];
  totalLabel: string;
  accounts: PortalPaymentAccount[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<{ url: string; key: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (packageIds.length === 0) return null;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { url?: string; key?: string; name?: string; error?: string };
      if (!res.ok || !json.url || !json.key) {
        setError(json.error ?? "No se pudo subir el comprobante.");
        return;
      }
      setProof({ url: json.url, key: json.key, name: json.name ?? file.name });
    } catch {
      setError("Error de conexión al subir el comprobante.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!proof) {
      setError("Adjunta la captura o PDF de tu comprobante de pago.");
      return;
    }
    startTransition(async () => {
      const res = await submitPackagePaymentProof({
        packageIds,
        proofUrl: proof.url,
        proofKey: proof.key,
        note: note.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDone(true);
      setProof(null);
      setNote("");
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setDone(false);
          setOpen(true);
        }}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"
      >
        <CreditCard className="h-4 w-4" />
        Métodos de pago / Subir comprobante
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Métodos de pago y comprobante"
        description={`Monto pendiente a pagar: ${totalLabel} (${packageIds.length} ${packageIds.length === 1 ? "paquete" : "paquetes"})`}
      >
        <div className="space-y-5">
          {/* Cuentas configuradas en Ajustes */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Cuentas disponibles para pagar
            </h3>
            {accounts.length === 0 ? (
              <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                Consulta con un asesor por WhatsApp los datos de pago vigentes.
              </p>
            ) : (
              <ul className="space-y-2">
                {accounts.map((a) => (
                  <li key={a.id} className="rounded-xl border bg-muted/25 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      {a.label} · <span className="text-muted-foreground">{PAYMENT_METHOD_LABEL[a.method]} ({a.currency})</span>
                    </p>
                    <dl className="mt-1 space-y-0.5 text-muted-foreground">
                      {Object.entries(a.details).map(([k, v]) => (
                        <div key={k}>
                          <span className="font-medium text-foreground">{k}:</span> {v}
                        </div>
                      ))}
                    </dl>
                    {a.instructions ? <p className="mt-1 italic text-muted-foreground">{a.instructions}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {done ? (
            <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ¡Comprobante enviado correctamente!
              </p>
              <p className="text-xs">
                Nuestro equipo revisará tu pago y al aprobarlo verás tu paquete marcado como <strong>Pagado ✓</strong>.
              </p>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cerrar
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border bg-background p-4">
              <h3 className="text-sm font-semibold">Subir comprobante de pago</h3>
              {error ? (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  {error}
                </p>
              ) : null}

              <Field label="Método y referencia (opcional)" hint="Ej: Zelle #48291, Binance Pay, Pago Móvil ref 1234">
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ej: Pago Móvil ref 123456"
                  maxLength={240}
                />
              </Field>

              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploading || pending}
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploading ? "Subiendo…" : proof ? "Cambiar comprobante" : "Seleccionar captura o PDF"}
                  </Button>
                  {proof ? (
                    <span className="text-xs font-medium text-emerald-700">✓ {proof.name}</span>
                  ) : null}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button type="submit" disabled={!proof || uploading || pending}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Enviar comprobante
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </>
  );
}
