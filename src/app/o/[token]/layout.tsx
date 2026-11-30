import type { Metadata } from "next";

// El enlace del portal es privado: no indexar.
export const metadata: Metadata = {
  title: "Seguimiento de tu orden",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen">{children}</div>;
}
