"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, PackagePlus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { searchClients, type ClientHit } from "@/actions/warehouse";

export function ClientSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ClientHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      setSearched(false);
      setError(null);
      return;
    }
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await searchClients(term);
      if (id !== reqId.current) return; // llegó una respuesta vieja
      setLoading(false);
      setSearched(true);
      if (res.ok) {
        setHits(res.clients);
        setError(null);
      } else {
        setError(res.error);
      }
    }, 200); // debounce
    return () => clearTimeout(t);
  }, [q]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    // Escáner / teclado: Enter con un único resultado abre directamente su ficha
    if (e.key === "Enter" && hits.length === 1) router.push(`/bodega/clientes/${hits[0].id}`);
  }

  return (
    <div data-tour="wh-search" className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Código de cliente (GS-1042) o cédula"
          aria-label="Buscar cliente por código o cédula"
          autoComplete="off"
          className="h-14 pl-12 text-lg"
        />
        {loading ? <Loader2 className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-muted-foreground" /> : null}
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {searched && !loading && !error && hits.length === 0 ? (
        <p className="rounded-md border bg-card p-4 text-sm text-muted-foreground">No encontramos clientes con «{q.trim()}». Revisa el código o la cédula.</p>
      ) : null}

      <ul className="space-y-3" aria-live="polite">
        {hits.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2">
                <span className="rounded bg-primary px-2 py-0.5 font-mono text-sm text-primary-foreground">{c.clientCode}</span>
                <span className="text-lg font-medium">{c.fullName}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {[c.nationalId, c.phone, [c.city, c.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-muted-foreground">{c.packagesAtWarehouse} paquete(s) activo(s)</p>
            </div>
            <Link href={`/bodega/clientes/${c.id}`} className={buttonVariants({ size: "lg" })}>
              <PackagePlus className="h-5 w-5" /> Registrar paquete
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
