import Link from "next/link";
import { Phone } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { getSettings } from "@/services/settings.service";
import { onlyDigits } from "@/lib/utils";
import { TourProvider } from "@/components/tour/tour-provider";
import { PortalAmbientBackdrop } from "@/components/portal/ambient-backdrop";
import { getToursSeen } from "@/services/tours.service";

export const dynamic = "force-dynamic";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.4-1.7a11.9 11.9 0 0 0 5.6 1.4h.1c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.5-8.3ZM12 21.7a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.8 9.8 0 0 1-1.5-5.2C2.1 6.4 6.5 2 12 2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.9-9.8 9.9Zm5.4-7.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.4-.5.3-.4c.1-.2.1-.3 0-.5l-.9-2.1c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.9 1.1 2.9.7 3.4.7.5-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4Z" />
    </svg>
  );
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRolePage(CLIENT_ROLES);
  const [settings, seen] = await Promise.all([getSettings(), getToursSeen(me.id)]);
  const support = settings.supportPhone ?? settings.whatsappNumber;
  const wa = settings.whatsappNumber ? `https://wa.me/${onlyDigits(settings.whatsappNumber)}` : null;

  return (
    <TourProvider areas={["client"]} seen={seen} welcomeTourId="client-start" homePath="/portal" helpPath="/portal/ayuda">
    <div className="relative min-h-screen bg-background">
      <PortalAmbientBackdrop />
      <header className="relative z-10 border-b bg-card/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/portal" aria-label="Ir al inicio"><BrandLogo name={settings.businessName} logoUrl={settings.logoUrl} className="h-9 sm:h-11" /></Link>
          {settings.tagline ? <p className="hidden flex-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground md:block">{settings.tagline}</p> : <span className="flex-1" />}
          {support ? (
            <div data-tour="c-support" className="flex items-center gap-3">
              <div className="text-right leading-tight">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Soporte</p>
                <p className="flex items-center justify-end gap-1 text-sm font-semibold"><Phone className="h-3 w-3 sm:hidden" />{support}</p>
              </div>
              {wa ? (
                <a href={wa} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp a soporte" className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500 text-white hover:bg-emerald-600">
                  <WhatsAppIcon className="h-6 w-6" />
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>
      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">{children}</div>
      <footer className="relative z-10 mt-8 border-t bg-card/85 py-6 text-center text-sm text-muted-foreground backdrop-blur-sm print:hidden">
        <nav className="flex justify-center gap-6">
          <Link href="/portal" className="hover:text-foreground">Inicio</Link>
          <Link href="/portal?status=IN_TRANSIT" className="hover:text-foreground">Estatus</Link>
          <Link href="/portal/cotizar" className="hover:text-foreground">Cotizar</Link>
          <Link href="/portal/ayuda" className="hover:text-foreground">Ayuda</Link>
        </nav>
      </footer>
    </div>
    </TourProvider>
  );
}
