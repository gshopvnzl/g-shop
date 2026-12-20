import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { AuthSplit } from "@/components/auth/auth-split";
import { Field } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { resetPassword } from "@/actions/auth";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";
import { getSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Nueva contraseña",
  robots: { index: false, follow: false },
};

async function isResetTokenValid(rawToken: string): Promise<boolean> {
  const token = rawToken.trim();
  if (token.length < 16 || token.length > 200) return false;
  const record = await prisma.accessToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      purpose: true,
      orderId: true,
      expiresAt: true,
      revokedAt: true,
      usedAt: true,
      user: { select: { isActive: true, deletedAt: true } },
    },
  });
  return (
    !!record &&
    record.purpose === "LOGIN" &&
    record.orderId === null &&
    !record.revokedAt &&
    !record.usedAt &&
    record.expiresAt > new Date() &&
    !!record.user &&
    record.user.isActive &&
    !record.user.deletedAt
  );
}

export default async function ResetPasswordPage(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;
  const [settings, valid] = await Promise.all([getSettings(), isResetTokenValid(token)]);

  return (
    <AuthSplit
      businessName={settings.businessName}
      tagline={settings.tagline}
      logoUrl={settings.logoUrl}
      logoDarkUrl={settings.logoDarkUrl}
    >
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Crear nueva contraseña</h1>
          <p className="text-sm text-muted-foreground">
            {valid
              ? "Elige una contraseña nueva de al menos 8 caracteres para recuperar el acceso a tu cuenta."
              : "Este enlace ya no está disponible."}
          </p>
        </div>

        {valid ? (
          <ActionForm
            action={resetPassword}
            submitLabel="Guardar nueva contraseña"
            buttonClassName="h-12 w-full rounded-xl text-base font-bold"
          >
            <input type="hidden" name="token" value={token} />
            <Field label="Nueva contraseña" hint="Mínimo 8 caracteres">
              <PasswordInput
                name="newPassword"
                autoComplete="new-password"
                placeholder="••••••••"
                minLength={8}
                maxLength={100}
                required
                autoFocus
              />
            </Field>
            <Field label="Confirmar contraseña">
              <PasswordInput
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="••••••••"
                minLength={8}
                maxLength={100}
                required
              />
            </Field>
          </ActionForm>
        ) : (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Enlace inválido o vencido</p>
                <p className="mt-0.5 text-destructive/90">
                  Los enlaces de recuperación vencen después de 30 minutos o al usarse una vez. Solicita uno nuevo para continuar.
                </p>
              </div>
            </div>

            <Link
              href="/recuperar"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-95"
            >
              Solicitar un nuevo enlace
            </Link>
          </div>
        )}

        <div className="text-center">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </AuthSplit>
  );
}
