"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";

type Props = {
  action: (fd: FormData) => Promise<ActionResult<any>>;
  children: ReactNode;
  submitLabel?: string;
  resetOnSuccess?: boolean;
  className?: string;
  buttonVariant?: ButtonProps["variant"];
  buttonClassName?: string;
  hideButton?: boolean;
  onSuccess?: (res: any) => void;
};

/** Formulario genérico para Server Actions que devuelven { ok, error?, redirectTo? }. */
export function ActionForm({
  action, children, submitLabel = "Guardar cambios", resetOnSuccess, className,
  buttonVariant = "default", buttonClassName, hideButton, onSuccess,
}: Props) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await action(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (resetOnSuccess) ref.current?.reset();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      onSuccess?.(res);
      const to = (res as { redirectTo?: string }).redirectTo;
      if (to) router.push(to);
      else router.refresh();
    });
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className={cn("space-y-4", className)}>
      {children}
      {error ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {hideButton ? null : (
        <div className="flex items-center gap-3">
          <Button type="submit" data-tour="form-submit" variant={buttonVariant} disabled={pending} className={buttonClassName}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {submitLabel}
          </Button>
          {saved ? (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <Check className="h-4 w-4" /> Guardado
            </span>
          ) : null}
        </div>
      )}
    </form>
  );
}
