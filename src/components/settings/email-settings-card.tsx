"use client";
import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Mail, Send, AlertTriangle } from "lucide-react";
import { sendDiagnosticEmail } from "@/actions/email-test";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function EmailSettingsCard({
  status,
  defaultEmail,
}: {
  status: { configured: boolean; provider: "GMAIL" | "RESEND" | "NONE"; sender: string | null };
  defaultEmail: string;
}) {
  const [to, setTo] = useState(defaultEmail);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function handleSend() {
    setResult(null);
    startTransition(async () => {
      const res = await sendDiagnosticEmail(to);
      if (res.ok) setResult({ ok: true, text: res.message });
      else setResult({ ok: false, text: res.error });
    });
  }

  return (
    <Card data-tour="set-email">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Mail className="h-4 w-4 text-brand-strong" /> Correos automáticos a clientes
        </CardTitle>
        <CardDescription>
          Envía avisos automáticos cuando un paquete llega a bodega, está listo para retiro en Venezuela o se aprueba su pago.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {status.configured ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Activo vía <strong>{status.provider === "GMAIL" ? "Gmail SMTP" : "Resend"}</strong>
              {status.sender ? (
                <>
                  {" "}
                  (<span className="font-mono">{status.sender}</span>)
                </>
              ) : null}
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              No se detectaron <code className="font-mono">GMAIL_USER</code> y <code className="font-mono">GMAIL_APP_PASSWORD</code> en este servidor. Agrégalas en Vercel → Environment Variables (Production) y haz Redeploy.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="correo@ejemplo.com"
            className="h-10 max-w-xs"
            aria-label="Correo destino de prueba"
          />
          <Button type="button" variant="outline" className="h-10" disabled={pending || !to.trim()} onClick={handleSend}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Enviar correo de prueba
          </Button>
        </div>

        {result ? (
          <p
            role={result.ok ? "status" : "alert"}
            className={
              result.ok
                ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                : "rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            }
          >
            {result.text}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
