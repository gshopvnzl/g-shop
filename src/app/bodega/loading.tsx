export default function BodegaLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Cargando bodega…">
      <div className="h-36 rounded-2xl border bg-card/80 p-6">
        <div className="h-7 w-56 rounded-xl bg-muted" />
        <div className="mt-4 h-12 w-full rounded-xl bg-muted/70" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 rounded-2xl border bg-card/80 p-4" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-64 rounded-2xl border bg-card/80 p-5" />
        <div className="h-64 rounded-2xl border bg-card/80 p-5" />
      </div>
    </div>
  );
}
