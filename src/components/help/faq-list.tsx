import { ChevronDown } from "lucide-react";
import type { Faq } from "@/lib/help-content";

export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y rounded-2xl border bg-card">
      {items.map((f) => (
        <details key={f.q} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {f.q}
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
          </summary>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function GlossaryList({ items }: { items: { label: string; text: string }[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((s, i) => (
        <li key={s.label} className="flex gap-3 rounded-xl border bg-card p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground">{i + 1}</span>
          <span><strong className="block">{s.label}</strong><span className="text-sm text-muted-foreground">{s.text}</span></span>
        </li>
      ))}
    </ol>
  );
}
