"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, PackageSearch, Users, Wallet, Settings, LogOut, Boxes, UserCog, Warehouse, HelpCircle } from "lucide-react";
import { logout } from "@/actions/auth";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/logo";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  tour: string;
};

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Principal",
    items: [
      { href: "/admin", label: "Resumen", icon: LayoutDashboard, exact: true, tour: "nav-resumen" },
      { href: "/admin/orders", label: "Órdenes", icon: PackageSearch, tour: "nav-ordenes" },
      { href: "/admin/clients", label: "Clientes", icon: Users, tour: "nav-clientes" },
      { href: "/admin/payments", label: "Pagos", icon: Wallet, tour: "nav-pagos" },
    ],
  },
  {
    title: "Logística",
    items: [
      { href: "/admin/packages", label: "Paquetes", icon: Boxes, tour: "nav-paquetes" },
      { href: "/bodega", label: "Bodega", icon: Warehouse, tour: "nav-bodega" },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/admin/users", label: "Equipo", icon: UserCog, tour: "nav-equipo" },
      { href: "/admin/settings", label: "Ajustes", icon: Settings, tour: "nav-ajustes" },
      { href: "/admin/ayuda", label: "Ayuda", icon: HelpCircle, tour: "nav-ayuda" },
    ],
  },
];

const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

export function AdminNav({
  businessName,
  logoUrl,
  userName,
  badges = {},
}: {
  businessName: string;
  logoUrl?: string | null;
  userName: string;
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const initial = (userName.trim()[0] ?? "A").toUpperCase();

  function renderLink({ href, label, icon: Icon, exact, tour }: NavItem) {
    const active = exact ? pathname === href : pathname.startsWith(href);
    const count = badges[href] ?? 0;
    return (
      <Link
        key={href}
        href={href}
        data-tour={tour}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
          active
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-foreground/75 hover:bg-muted/80 hover:text-foreground",
        )}
      >
        <Icon
          className={cn(
            "h-4 w-4 shrink-0 transition-colors",
            active ? "text-brand" : "text-muted-foreground group-hover:text-foreground",
          )}
        />
        <span className="flex-1">{label}</span>
        {count > 0 ? (
          <span
            className={cn(
              "inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none",
              active ? "bg-brand text-brand-foreground" : "bg-brand text-brand-foreground",
            )}
          >
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <aside className="sticky top-0 z-20 flex shrink-0 flex-col border-b bg-card shadow-sm md:h-screen md:w-64 md:overflow-y-auto md:border-b-0 md:border-r md:shadow-none">
      {/* Cabecera de marca */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-4 md:block md:py-5">
        <Link href="/admin" aria-label="Ir al resumen" className="flex items-center gap-2.5">
          {logoUrl ? (
            <BrandLogo name={businessName || "Logo"} logoUrl={logoUrl} className="h-12 md:h-14" />
          ) : businessName.trim() ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-mark.png"
                alt={businessName}
                className="h-11 w-11 shrink-0 scale-125 object-contain"
              />
              <p className="truncate font-display text-lg font-bold tracking-tight text-foreground">{businessName}</p>
            </>
          ) : (
            <span className="inline-flex h-14 w-24 items-center justify-start overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-mark.png"
                alt="Logo"
                className="h-20 w-20 shrink-0 scale-125 object-contain"
              />
            </span>
          )}
        </Link>
        <span className="inline-flex items-center rounded-full bg-accent/60 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent-foreground md:mt-2.5">
          Panel de gestión
        </span>
      </div>

      {/* Navegación móvil (horizontal) */}
      <nav aria-label="Menú principal" className="flex gap-1 overflow-x-auto px-3 py-2.5 md:hidden">
        {ALL_ITEMS.map(renderLink)}
      </nav>

      {/* Navegación escritorio (agrupada por secciones) */}
      <nav aria-label="Menú principal" className="hidden flex-1 space-y-5 px-3.5 py-4 md:block">
        {GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {group.title}
            </p>
            <div className="space-y-0.5">{group.items.map(renderLink)}</div>
          </div>
        ))}
      </nav>

      {/* Tarjeta de usuario + cerrar sesión */}
      <div className="hidden border-t border-border/60 p-3.5 md:block">
        <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-brand-foreground">
            {initial}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
            <p className="text-[11px] text-muted-foreground">Administrador</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
