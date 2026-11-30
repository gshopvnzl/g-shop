import Link from "next/link";
import { Sparkles } from "lucide-react";
import { AuthSplit } from "@/components/auth/auth-split";
import { RegisterForm } from "@/components/auth/register-form";
import { getActiveOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Crear cuenta" };

export default async function RegisterPage() {
  const [settings, origins] = await Promise.all([getSettings(), getActiveOrigins()]);
  const countryOptions = [
    { country: "Venezuela", prefix: settings.clientCodePrefix },
    ...origins
      .filter((o) => o.code !== "OTHER" && o.label.toLowerCase() !== "venezuela")
      .map((o) => ({ country: o.label, prefix: o.clientPrefix || settings.clientCodePrefix })),
  ];
  return (
    <AuthSplit businessName={settings.businessName} tagline={settings.tagline} logoUrl={settings.logoUrl} logoDarkUrl={settings.logoDarkUrl} mode="register">
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Crea tu cuenta</h1>
          <p className="flex items-start gap-2 rounded-xl border border-brand/25 bg-accent/40 px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground sm:text-sm">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" />
            <span>
              Al registrarte te asignamos tu <strong>Código de Cliente</strong> al instante para identificar tus compras, pre-alertas y envíos.
            </span>
          </p>
        </div>

        <RegisterForm countryOptions={countryOptions} />

        <p className="text-center text-xs text-muted-foreground">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-brand-strong hover:underline">
            Inicia sesión aquí
          </Link>
        </p>
      </div>
    </AuthSplit>
  );
}
