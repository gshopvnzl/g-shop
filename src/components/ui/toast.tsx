"use client";
import { useEffect } from "react";
import { CheckCircle2, X } from "lucide-react";

export type ToastMessage = {
  title: string;
  description?: string;
};

/** Notificación flotante accesible (auto-cierra en 5 s). */
export function Toast({ toast, onClose }: { toast: ToastMessage | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(onClose, 5000);
    return () => clearTimeout(id);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed bottom-5 right-5 z-50 flex w-[min(92vw,24rem)] items-start gap-3 rounded-2xl border border-emerald-300 bg-card p-4 text-card-foreground shadow-xl ring-1 ring-black/5"
    >
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold leading-snug">{toast.title}</p>
        {toast.description ? <p className="text-xs leading-relaxed text-muted-foreground">{toast.description}</p> : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar notificación"
        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
