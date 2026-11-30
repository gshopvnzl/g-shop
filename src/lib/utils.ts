import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export function formatMoney(value: unknown, currency: string = "USD") {
  const n = Number(String(value ?? 0));
  if (currency === "VES") {
    // Bolívares: «Bs. 1,234.50» (Intl muestra "VES 1,234.50")
    return `Bs. ${new Intl.NumberFormat("es-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`;
  }
  try {
    return new Intl.NumberFormat("es-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

export function formatDate(d?: Date | string | null, withTime = false) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export const onlyDigits = (s?: string | null) => (s ?? "").replace(/\D/g, "");

export const todayISO = () => new Date().toISOString().slice(0, 10);
