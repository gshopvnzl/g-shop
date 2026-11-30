"use client";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/errors";

type Props = {
  action: () => Promise<ActionResult<any>>;
  children: ReactNode;
  confirmMessage?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  onSuccess?: (res: any) => void;
};

/** Botón que ejecuta una Server Action (con confirmación opcional) y muestra el error si falla. */
export function ActionButton({ action, children, confirmMessage, variant = "outline", size = "sm", className, onSuccess }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run() {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setError(null);
    start(async () => {
      const res = await action();
      if (!res.ok) return setError(res.error);
      onSuccess?.(res);
      const to = (res as { redirectTo?: string }).redirectTo;
      if (to) router.push(to);
      else router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant={variant} size={size} className={className} onClick={run} disabled={pending}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {children}
      </Button>
      {error ? <span role="alert" className="max-w-xs text-xs text-destructive">{error}</span> : null}
    </span>
  );
}
