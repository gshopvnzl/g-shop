import { cn } from "@/lib/utils";

/**
 * Logo de la marca. Si el admin subió uno personalizado en Ajustes, se usa ese;
 * si no, cae al logo por defecto (/brand/logo.png o /brand/logo-white.png).
 */
export function BrandLogo({
  name = "Go Shop",
  onDark = false,
  logoUrl,
  logoDarkUrl,
  className,
}: {
  name?: string;
  onDark?: boolean;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  className?: string;
}) {
  const src = onDark
    ? logoDarkUrl || logoUrl || "/brand/logo-white.png"
    : logoUrl || "/brand/logo.png";

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`${name} · Agente de Compras`}
      className={cn("h-10 w-auto object-contain", className)}
    />
  );
}
