import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const PAGE_SIZE = 50;

/** Convierte ?page=N en un entero >= 1 seguro. */
export function parsePage(raw?: string): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

function buildHref(basePath: string, params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, v);
  }
  if (page > 1) qs.set("page", String(page));
  const str = qs.toString();
  return str ? `${basePath}?${str}` : basePath;
}

function visiblePages(current: number, totalPages: number): (number | "dots")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages: (number | "dots")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push("dots");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("dots");
  pages.push(totalPages);
  return pages;
}

/** Paginación basada en URL (?page=2) conservando filtros activos. */
export function Pagination({
  basePath,
  page,
  total,
  pageSize = PAGE_SIZE,
  params = {},
}: {
  basePath: string;
  page: number;
  total: number;
  pageSize?: number;
  params?: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(page, totalPages);
  const from = (safePage - 1) * pageSize + 1;
  const to = Math.min(total, safePage * pageSize);
  const pages = visiblePages(safePage, totalPages);

  return (
    <nav
      aria-label="Paginación"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card/90 px-4 py-3 text-sm"
    >
      <p className="text-xs text-muted-foreground sm:text-sm">
        Mostrando <strong className="text-foreground">{from}–{to}</strong> de{" "}
        <strong className="text-foreground">{total}</strong>
      </p>

      <div className="flex items-center gap-1">
        {safePage > 1 ? (
          <Link
            href={buildHref(basePath, params, safePage - 1)}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted sm:text-sm"
          >
            <ChevronLeft className="h-4 w-4" /> Anterior
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-border/60 bg-muted/40 px-3 text-xs font-medium text-muted-foreground/60 sm:text-sm">
            <ChevronLeft className="h-4 w-4" /> Anterior
          </span>
        )}

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p, idx) =>
            p === "dots" ? (
              <span key={`d-${idx}`} className="px-2 text-muted-foreground">…</span>
            ) : (
              <Link
                key={p}
                href={buildHref(basePath, params, p)}
                aria-current={p === safePage ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg px-2.5 text-sm font-medium transition-colors",
                  p === safePage
                    ? "bg-primary text-primary-foreground"
                    : "border border-input bg-card hover:bg-muted",
                )}
              >
                {p}
              </Link>
            ),
          )}
        </div>

        {safePage < totalPages ? (
          <Link
            href={buildHref(basePath, params, safePage + 1)}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted sm:text-sm"
          >
            Siguiente <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-border/60 bg-muted/40 px-3 text-xs font-medium text-muted-foreground/60 sm:text-sm">
            Siguiente <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
