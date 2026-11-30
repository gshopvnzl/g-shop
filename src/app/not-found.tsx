import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-3xl font-semibold">No encontramos esta página</h1>
      <p className="text-muted-foreground">
        Si llegaste desde un enlace de seguimiento, puede haber vencido. Pide uno nuevo a tu Personal Shopper.
      </p>
      <Link href="/" className="text-sm text-primary underline">Ir al inicio</Link>
    </main>
  );
}
