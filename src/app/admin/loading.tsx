export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Cargando…">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-xl bg-muted" />
          <div className="h-4 w-64 rounded-lg bg-muted/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-32 rounded-xl bg-muted" />
          <div className="h-10 w-32 rounded-xl bg-muted/70" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl border bg-card/80 p-5">
            <div className="h-3.5 w-28 rounded bg-muted" />
            <div className="mt-4 h-7 w-24 rounded-lg bg-muted/80" />
          </div>
        ))}
      </div>

      <div className="h-80 rounded-2xl border bg-card/80 p-5">
        <div className="h-5 w-40 rounded bg-muted" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 rounded-xl bg-muted/60" />
          ))}
        </div>
      </div>
    </div>
  );
}
