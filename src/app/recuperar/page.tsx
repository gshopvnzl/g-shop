import { AuthSplit } from "@/components/auth/auth-split";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Recuperar contraseña",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  const settings = await getSettings();
  return (
    <AuthSplit
      businessName={settings.businessName}
      tagline={settings.tagline}
      logoUrl={settings.logoUrl}
      logoDarkUrl={settings.logoDarkUrl}
    >
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">¿Olvidaste tu contraseña?</h1>
          <p className="text-sm text-muted-foreground">
            Ingresa el correo de tu cuenta y te enviaremos un enlace válido por 30 minutos para elegir una nueva contraseña.
          </p>
        </div>

        <ForgotPasswordForm />
      </div>
    </AuthSplit>
  );
}
