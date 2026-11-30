"use client";
import { useState } from "react";
import { CheckCircle2, KeyRound } from "lucide-react";
import { resetClientPassword } from "@/actions/clients";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";

export function ClientPasswordButton({
  clientId,
  clientName,
  clientCode,
  email,
}: {
  clientId: string;
  clientName: string;
  clientCode?: string | null;
  email?: string | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Cambiar contraseña de acceso del cliente"
        className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <KeyRound className="h-3.5 w-3.5 text-brand-strong" /> Clave
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Cambiar clave de ${clientName}`}
        description={`${clientCode ? `${clientCode} · ` : ""}${email ? `Correo: ${email}` : "Sin correo registrado"}`}
      >
        {!email ? (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
            Este cliente aún no tiene correo electrónico registrado. Entra a <strong>Ver ficha</strong>, agrégale su correo y luego podrás asignarle su clave de acceso.
          </p>
        ) : (
          <ActionForm
            action={resetClientPassword.bind(null, clientId)}
            submitLabel="Actualizar contraseña"
            resetOnSuccess
            onSuccess={() => setOpen(false)}
          >
            <div className="space-y-3">
              <Field label="Nueva contraseña" hint="Mínimo 8 caracteres. Usa el ícono del ojo para verificarla antes de guardar.">
                <PasswordInput name="password" autoComplete="new-password" placeholder="••••••••" minLength={8} required />
              </Field>
              <Field label="Confirmar nueva contraseña">
                <PasswordInput name="confirmPassword" autoComplete="new-password" placeholder="••••••••" minLength={8} required />
              </Field>
            </div>
          </ActionForm>
        )}
      </Modal>
    </>
  );
}

export function ClientPasswordCard({
  clientId,
  email,
  hasPassword,
}: {
  clientId: string;
  email?: string | null;
  hasPassword: boolean;
}) {
  const [saved, setSaved] = useState(false);

  return (
    <Card data-tour="client-password">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4 text-brand-strong" />
          Acceso al portal · Cambiar clave
        </CardTitle>
        <CardDescription>
          {email ? (
            <>
              Inicia sesión con <strong className="text-foreground">{email}</strong>{" "}
              {hasPassword ? "(clave configurada)." : "(aún sin clave asignada)."}
            </>
          ) : (
            "Guarda primero un correo electrónico en el formulario de la izquierda para habilitar su acceso."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {saved ? (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Contraseña actualizada. Ya puedes compartirla con el cliente.</span>
          </p>
        ) : null}

        {email ? (
          <ActionForm
            action={resetClientPassword.bind(null, clientId)}
            submitLabel="Guardar nueva clave"
            buttonVariant="outline"
            resetOnSuccess
            onSuccess={() => setSaved(true)}
          >
            <div className="space-y-3">
              <Field label="Nueva contraseña" hint="Mínimo 8 caracteres.">
                <PasswordInput name="password" autoComplete="new-password" placeholder="••••••••" minLength={8} required />
              </Field>
              <Field label="Repite la contraseña">
                <PasswordInput name="confirmPassword" autoComplete="new-password" placeholder="••••••••" minLength={8} required />
              </Field>
            </div>
          </ActionForm>
        ) : null}
      </CardContent>
    </Card>
  );
}
