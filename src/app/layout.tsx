import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Go Shop · Agente de Compras", template: "%s · Go Shop" },
  description: "Agente de compras: cotizaciones, órdenes, pagos y seguimiento de tus envíos.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#E17602",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen overflow-x-hidden">{children}</body>
    </html>
  );
}
