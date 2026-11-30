export default function PortalLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Cargando tu panel…">
      <div className="h-64 rounded-3xl border bg-card/80 p-6 sm:p-10">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="mt-3 h-9 w-64 rounded-xl bg-muted/80" />
        <div className="mt-6 flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 w-32 rounded-full bg-muted/70" />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-11 w-full rounded-xl bg-muted sm:w-44" />
          ))}
        </div>
      </div>

      <div className="h-48 rounded-2xl border bg-card/80 p-6">
        <div className="h-5 w-44 rounded bg-muted" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="h-28 rounded-xl bg-muted/60" />
          <div className="h-28 rounded-xl bg-muted/60" />
        </div>
      </div>
    </div>
  );
}
