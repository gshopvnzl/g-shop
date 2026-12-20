import Link from "next/link";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { AuthSplit } from "@/components/auth/auth-split";
import { Field, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { login } from "@/actions/auth";
import { getSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Iniciar sesión" };

export default async function LoginPage(props: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await props.searchParams;
  const settings = await getSettings();
  return (
    <AuthSplit businessName={settings.businessName} tagline={settings.tagline} logoUrl={settings.logoUrl} logoDarkUrl={settings.logoDarkUrl} mode="login">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Bienvenido(a) de nuevo</h1>
          <p className="text-sm text-muted-foreground">Entra con tu cuenta de cliente, bodega o administrador.</p>
        </div>

        {reset === "1" ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.</span>
          </div>
        ) : null}

        <ActionForm action={login} submitLabel="Iniciar sesión" buttonClassName="h-12 w-full rounded-xl text-base font-bold">
          <input type="hidden" name="next" value={next ?? ""} />
          <Field label="Correo electrónico">
            <Input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="tu@correo.com"
              required
              autoFocus
            />
          </Field>
          <div className="space-y-1.5">
            <Field label="Contraseña">
              <PasswordInput
                name="password"
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
            </Field>
            <div className="flex justify-end">
              <Link href="/recuperar" className="text-xs font-semibold text-brand-strong hover:underline">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
          </div>
        </ActionForm>

        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-border/80" />
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-wide">
            <span className="bg-card px-3 text-muted-foreground">¿Solo quieres cotizar?</span>
          </div>
        </div>

        <Link
          href="/cotizar"
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-emerald-800 transition-all hover:-translate-y-0.5 hover:bg-emerald-50 hover:shadow-sm"
        >
          <MessageCircle className="h-4 w-4 text-emerald-600" />
          Pedir una cotización por WhatsApp
        </Link>

        <p className="text-center text-xs text-muted-foreground">
          ¿Aún no tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-brand-strong hover:underline">
            Regístrate y obtén tu Código de Cliente
          </Link>
        </p>
      </div>
    </AuthSplit>
  );
}
