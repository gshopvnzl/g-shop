import Link from "next/link";
import type { ReactNode } from "react";
import { BellRing, Globe2, MessageCircle, PackageCheck, Truck } from "lucide-react";
import { LogisticsIllustration } from "@/components/auth/logistics-illustration";
import { BrandLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const POINTS = [
  { icon: PackageCheck, title: "Compramos por ti", text: "Tu agente de compras en tiendas del exterior, con seguridad y respaldo." },
  { icon: BellRing, title: "Pre-alerta en segundos", text: "Avisa tu tracking desde el portal para agilizar la recepción en bodega." },
  { icon: Truck, title: "Seguimiento en cada paso", text: "Peso, medidas y estado en tiempo real, desde el almacén hasta tus manos." },
  { icon: MessageCircle, title: "Cotiza por WhatsApp", text: "Envíanos los enlaces y te respondemos con tu presupuesto claro." },
];

const AUTH_BANNER_PLANES: { top: string; reverse?: boolean; duration: string; delay: string; size: string }[] = [
  { top: "top-[7%]", duration: "19s", delay: "0s", size: "h-12 w-64 sm:h-14 sm:w-72" },
  { top: "top-[19%]", reverse: true, duration: "22s", delay: "-6s", size: "h-11 w-56 sm:h-12 sm:w-64" },
  { top: "bottom-[18%]", duration: "23s", delay: "-11s", size: "h-11 w-56 sm:h-12 sm:w-64" },
  { top: "bottom-[6%]", reverse: true, duration: "20s", delay: "-15s", size: "h-12 w-64 sm:h-14 sm:w-72" },
];

/** Avión minimalista arrastrando una pancarta «G-Shop» en la cola (texto siempre legible de izq. a der.). */
function BannerPlaneSvg({ reverse = false, className }: { reverse?: boolean; className?: string }) {
  if (!reverse) {
    return (
      <svg viewBox="0 0 280 56" fill="none" className={className}>
        {/* Pancarta ondeando detrás de la cola */}
        <g className="auth-banner-flutter">
          <path
            d="M8 14 H116 L112 28 L116 42 H8 L16 28 Z"
            fill="hsl(var(--card))"
            fillOpacity="0.92"
            stroke="hsl(var(--brand))"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="20" y="18" width="4" height="20" rx="2" fill="hsl(var(--brand))" opacity="0.85" />
          <text
            x="68"
            y="33"
            textAnchor="middle"
            fill="hsl(var(--foreground))"
            fontSize="14"
            fontWeight="700"
            letterSpacing="0.06em"
            fontFamily="inherit"
          >
            G-Shop
          </text>
        </g>
        {/* Cuerda de arrastre */}
        <path d="M114 28 L166 28" stroke="hsl(var(--brand))" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.75" />
        {/* Avión mirando a la derecha */}
        <g transform="translate(164 8) rotate(-3)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M6 20 C24 12 66 10 100 17 C108 19 108 23 100 25 C66 32 24 30 6 20 Z" fill="hsl(var(--card))" fillOpacity="0.92" />
          <path d="M52 15 L34 -2 L48 -2 L72 14 Z" fill="hsl(var(--brand))" fillOpacity="0.4" />
          <path d="M52 26 L36 42 L50 42 L72 27 Z" fill="hsl(var(--brand))" fillOpacity="0.28" />
          <path d="M14 18 L4 5 L15 5 L28 16 Z" fill="hsl(var(--card))" fillOpacity="0.92" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 280 56" fill="none" className={className}>
      {/* Avión mirando a la izquierda */}
      <g transform="translate(116 8) scale(-1 1) rotate(-3)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M6 20 C24 12 66 10 100 17 C108 19 108 23 100 25 C66 32 24 30 6 20 Z" fill="hsl(var(--card))" fillOpacity="0.92" />
        <path d="M52 15 L34 -2 L48 -2 L72 14 Z" fill="hsl(var(--brand))" fillOpacity="0.4" />
        <path d="M52 26 L36 42 L50 42 L72 27 Z" fill="hsl(var(--brand))" fillOpacity="0.28" />
        <path d="M14 18 L4 5 L15 5 L28 16 Z" fill="hsl(var(--card))" fillOpacity="0.92" />
      </g>
      {/* Cuerda de arrastre */}
      <path d="M114 28 L166 28" stroke="hsl(var(--brand))" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.75" />
      {/* Pancarta ondeando detrás (texto siempre normal, sin invertir) */}
      <g className="auth-banner-flutter-reverse">
        <path
          d="M164 14 H272 L264 28 L272 42 H164 L168 28 Z"
          fill="hsl(var(--card))"
          fillOpacity="0.92"
          stroke="hsl(var(--brand))"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect x="254" y="18" width="4" height="20" rx="2" fill="hsl(var(--brand))" opacity="0.85" />
        <text
          x="212"
          y="33"
          textAnchor="middle"
          fill="hsl(var(--foreground))"
          fontSize="14"
          fontWeight="700"
          letterSpacing="0.06em"
          fontFamily="inherit"
        >
          G-Shop
        </text>
      </g>
    </svg>
  );
}

/** Layout dividido moderno: panel de marca animado a la izquierda, tarjeta con selector Login/Registro a la derecha. */
export function AuthSplit({
  businessName,
  tagline,
  logoUrl,
  logoDarkUrl,
  mode,
  children,
}: {
  businessName: string;
  tagline?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  mode?: "login" | "register";
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Lado izquierdo: marca + ilustración animada */}
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:col-span-5 lg:block xl:col-span-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--brand)/0.26),transparent_52%),radial-gradient(circle_at_bottom_left,hsl(var(--brand)/0.16),transparent_48%)]"
        />
        <LogisticsIllustration className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.22]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/65 via-primary/40 to-primary/85" />

        <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-12">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" aria-label="Inicio" className="transition-opacity hover:opacity-90">
              <BrandLogo name={businessName} onDark logoUrl={logoUrl} logoDarkUrl={logoDarkUrl} className="h-12 xl:h-14" />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/85 backdrop-blur-sm">
              <Globe2 className="h-3.5 w-3.5 text-brand" /> USA · China · Colombia → VZLA
            </span>
          </div>

          <div className="my-auto max-w-md space-y-6 py-8">
            <div className="space-y-2.5">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
                Tu agente de compras.
                <br />
                <span className="text-accent">Del mundo a tus manos.</span>
              </h2>
              {tagline ? <p className="text-sm leading-relaxed text-primary-foreground/75">{tagline}</p> : null}
            </div>

            <ul className="grid gap-3">
              {POINTS.map(({ icon: Icon, title, text }) => (
                <li
                  key={title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-sm transition-colors hover:border-brand/40 hover:bg-white/[0.07]"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-sm shadow-brand/30">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>
                    <strong className="block text-sm font-semibold text-white">{title}</strong>
                    <span className="text-xs leading-relaxed text-primary-foreground/70">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-primary-foreground/55">
            © {new Date().getFullYear()}{businessName.trim() ? ` ${businessName}` : ""} · Todos los derechos reservados
          </p>
        </div>
      </aside>

      {/* Lado derecho: tarjeta de formulario */}
      <main className="relative flex flex-col overflow-hidden bg-gradient-to-br from-background via-background to-accent/15 lg:col-span-7 xl:col-span-7">
        {/* Cabecera móvil */}
        <div className="relative overflow-hidden bg-primary px-6 py-5 text-primary-foreground lg:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_right,hsl(var(--brand)/0.28),transparent_60%)]"
          />
          <LogisticsIllustration className="pointer-events-none absolute inset-0 h-full w-full text-white/15" />
          <div className="relative flex items-center justify-between gap-3">
            <Link href="/" aria-label="Inicio">
              <BrandLogo name={businessName} onDark logoUrl={logoUrl} logoDarkUrl={logoDarkUrl} className="h-10" />
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
              <Globe2 className="h-3 w-3 text-brand" /> USA · China
            </span>
          </div>
        </div>

        {/* Detalle ambiental sutil en el fondo del panel derecho */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/[0.06] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-accent/25 blur-3xl"
        />

        {/* Aviones pasando con pancarta «G-Shop» en la cola */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
          {AUTH_BANNER_PLANES.map((p, i) => (
            <div key={i} className={`absolute inset-x-0 ${p.top} h-16`}>
              <div
                className={`${p.reverse ? "auth-banner-fly-reverse" : "auth-banner-fly"} absolute left-0 top-1 flex items-center text-primary/35`}
                style={{ animationDuration: p.duration, animationDelay: p.delay }}
              >
                <BannerPlaneSvg reverse={p.reverse} className={p.size} />
              </div>
            </div>
          ))}
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-10">
          <div className={cn("w-full", mode === "login" ? "max-w-md" : "max-w-xl")}>
            <div className="rounded-3xl border border-border/80 bg-card/95 p-6 shadow-xl shadow-black/[0.04] backdrop-blur-sm sm:p-8">
              {mode ? (
                <div className="mb-6 grid grid-cols-2 rounded-xl bg-muted/80 p-1 text-sm font-semibold">
                  <Link
                    href="/login"
                    className={cn(
                      "rounded-lg py-2 text-center transition-all",
                      mode === "login"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Iniciar sesión
                  </Link>
                  <Link
                    href="/registro"
                    className={cn(
                      "rounded-lg py-2 text-center transition-all",
                      mode === "register"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Crear cuenta
                  </Link>
                </div>
              ) : null}

              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
