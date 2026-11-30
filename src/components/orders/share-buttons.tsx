"use client";
import { useState, useTransition } from "react";
import { Copy, Check, MessageCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPortalLink, getWhatsAppLink } from "@/actions/links";

export function WhatsAppButton({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await getWhatsAppLink(orderId);
            if (!res.ok) return setError(res.error);
            window.open(res.url, "_blank", "noopener,noreferrer");
          })
        }
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
        Enviar por WhatsApp
      </Button>
      {error ? <span role="alert" className="max-w-xs text-xs text-destructive">{error}</span> : null}
    </span>
  );
}

export function CopyPortalLink({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await createPortalLink(orderId);
            if (!res.ok) return setError(res.error);
            setUrl(res.url);
            try {
              await navigator.clipboard.writeText(res.url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            } catch {
              /* el enlace queda visible para copiarlo a mano */
            }
          })
        }
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? "Enlace copiado" : "Copiar enlace del portal"}
      </Button>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="max-w-xs break-all text-xs text-primary underline">
          {url}
        </a>
      ) : null}
      {error ? <span role="alert" className="max-w-xs text-xs text-destructive">{error}</span> : null}
    </span>
  );
}
