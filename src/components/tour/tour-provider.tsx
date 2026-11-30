"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, GripVertical, HelpCircle, PlayCircle, X } from "lucide-react";
import { markTourSeen } from "@/actions/tours";
import { TOURS, getTour, tourForPath, type Tour, type TourArea } from "@/lib/tours";
import { cn } from "@/lib/utils";

const RESUME_KEY = "gs-tour-resume";

type Ctx = { tours: Tour[]; seen: Set<string>; start: (id: string) => void; activeId: string | null };
const TourContext = createContext<Ctx | null>(null);

export function useTour() {
  const c = useContext(TourContext);
  if (!c) throw new Error("useTour debe usarse dentro de <TourProvider>");
  return c;
}

type Rect = { top: number; left: number; width: number; height: number };

type ProviderProps = {
  areas: TourArea[];
  seen: string[];
  /** Tutorial que se ofrece (una sola vez) la primera vez que el usuario entra a `homePath`. */
  welcomeTourId?: string;
  homePath: string;
  helpPath?: string;
  children: ReactNode;
};

export function TourProvider({ areas, seen, welcomeTourId, homePath, helpPath, children }: ProviderProps) {
  const pathname = usePathname();
  const areasKey = areas.join(",");
  const tours = useMemo(() => TOURS.filter((t) => areas.includes(t.area)), [areasKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [active, setActive] = useState<{ id: string; index: number } | null>(null);
  const [seenSet, setSeenSet] = useState<Set<string>>(new Set(seen));
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Reanuda un recorrido que cruzó de una zona a otra (p. ej. admin → bodega) o que se recargó
  useEffect(() => {
    setMounted(true);
    try {
      const raw = sessionStorage.getItem(RESUME_KEY);
      if (!raw) return;
      const r = JSON.parse(raw) as { id: string; index: number };
      if (tours.some((t) => t.id === r.id)) setActive(r);
      else sessionStorage.removeItem(RESUME_KEY);
    } catch {
      /* sessionStorage no disponible */
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      if (active) sessionStorage.setItem(RESUME_KEY, JSON.stringify(active));
      else sessionStorage.removeItem(RESUME_KEY);
    } catch {
      /* ignorar */
    }
  }, [active]);

  const markSeen = useCallback((id: string) => {
    setSeenSet((s) => new Set(s).add(id));
    void markTourSeen(id);
  }, []);

  const start = useCallback((id: string) => {
    setMenuOpen(false);
    setActive({ id, index: 0 });
  }, []);

  const activeRef = useRef(active);
  activeRef.current = active;
  const close = useCallback(() => {
    if (activeRef.current) markSeen(activeRef.current.id);
    setActive(null);
  }, [markSeen]);

  const tour = active ? getTour(active.id) : undefined;
  const ctx = useMemo<Ctx>(() => ({ tours, seen: seenSet, start, activeId: active?.id ?? null }), [tours, seenSet, start, active?.id]);

  const contextTour = tourForPath(tours, pathname);
  const showPrompt = mounted && !active && !promptDismissed && !!welcomeTourId && !seenSet.has(welcomeTourId) && pathname === homePath && tours.some((t) => t.id === welcomeTourId);

  return (
    <TourContext.Provider value={ctx}>
      {children}

      {mounted && tour && active
        ? createPortal(
            <TourOverlay
              key={tour.id}
              tour={tour}
              index={active.index}
              onPrev={() => setActive((a) => (a && a.index > 0 ? { ...a, index: a.index - 1 } : a))}
              onNext={() => (active.index >= tour.steps.length - 1 ? close() : setActive((a) => (a ? { ...a, index: a.index + 1 } : a)))}
              onClose={close}
            />,
            document.body,
          )
        : null}

      {/* Aviso de bienvenida (solo la primera vez) */}
      {showPrompt ? (
        <div role="region" aria-label="Recorrido guiado" className="fixed bottom-40 right-4 z-40 w-[min(92vw,22rem)] rounded-2xl border bg-card p-4 shadow-2xl print:hidden sm:bottom-44">
          <p className="font-display text-base font-bold">¿Primera vez por aquí?</p>
          <p className="mt-1 text-sm text-muted-foreground">Te guiamos paso a paso por la app. Dura unos 2 o 3 minutos y puedes salir cuando quieras.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => start(welcomeTourId!)} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-brand-foreground hover:brightness-105">
              <PlayCircle className="h-4 w-4" /> Empezar recorrido
            </button>
            <button type="button" onClick={() => { setPromptDismissed(true); markSeen(welcomeTourId!); }} className="h-10 rounded-lg border px-3 text-sm hover:bg-muted">
              Ahora no
            </button>
          </div>
        </div>
      ) : null}

      {/* Botón flotante de ayuda arrastrable por los bordes de la pantalla */}
      {mounted && !active ? (
        <DraggableHelpDock
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          contextTour={contextTour}
          welcomeTourId={welcomeTourId}
          tours={tours}
          helpPath={helpPath}
          onStart={start}
        />
      ) : null}
    </TourContext.Provider>
  );
}

const HELP_DOCK_KEY = "gshop_help_dock_v1";

function DraggableHelpDock({
  menuOpen,
  setMenuOpen,
  contextTour,
  welcomeTourId,
  tours,
  helpPath,
  onStart,
}: {
  menuOpen: boolean;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  contextTour: Tour | undefined;
  welcomeTourId?: string;
  tours: Tour[];
  helpPath?: string;
  onStart: (id: string) => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  // Calcula posición inicial (restaura desde localStorage si existe; si no, borde inferior derecho)
  useEffect(() => {
    const pad = 16;
    const btnW = btnRef.current?.offsetWidth || 124;
    const btnH = btnRef.current?.offsetHeight || 48;
    const clamp = (x: number, y: number) => ({
      x: Math.max(pad, Math.min(window.innerWidth - btnW - pad, x)),
      y: Math.max(pad, Math.min(window.innerHeight - btnH - pad, y)),
    });

    try {
      const saved = window.localStorage.getItem(HELP_DOCK_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { side: "left" | "right"; yRatio: number };
        const x = parsed.side === "left" ? pad : window.innerWidth - btnW - pad;
        const y = parsed.yRatio * Math.max(1, window.innerHeight - btnH - pad * 2) + pad;
        setPos(clamp(x, y));
      } else {
        setPos(clamp(window.innerWidth - btnW - pad, window.innerHeight - btnH - 104));
      }
    } catch {
      setPos(clamp(window.innerWidth - btnW - pad, window.innerHeight - btnH - 104));
    }

    const onResize = () => {
      setPos((prev) => {
        if (!prev) return prev;
        const w = btnRef.current?.offsetWidth || 124;
        const h = btnRef.current?.offsetHeight || 48;
        const isLeft = prev.x < window.innerWidth / 2;
        return {
          x: isLeft ? pad : Math.max(pad, window.innerWidth - w - pad),
          y: Math.max(pad, Math.min(window.innerHeight - h - pad, prev.y)),
        };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos?.x ?? rect.left,
      originY: pos?.y ?? rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) >= 6) {
      d.moved = true;
      setDragging(true);
      setMenuOpen(false);
    }
    if (!d.moved) return;

    const pad = 12;
    const w = e.currentTarget.offsetWidth || 124;
    const h = e.currentTarget.offsetHeight || 48;
    const nextX = Math.max(pad, Math.min(window.innerWidth - w - pad, d.originX + dx));
    const nextY = Math.max(pad, Math.min(window.innerHeight - h - pad, d.originY + dy));
    setPos({ x: nextX, y: nextY });
  }

  function finishDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!d.moved) {
      setMenuOpen((o) => !o);
      return;
    }

    setDragging(false);
    const pad = 16;
    const w = e.currentTarget.offsetWidth || 124;
    const h = e.currentTarget.offsetHeight || 48;
    const curX = pos?.x ?? d.originX;
    const curY = pos?.y ?? d.originY;
    // Se adhiere suavemente al borde izquierdo o derecho más cercano
    const side: "left" | "right" = curX + w / 2 < window.innerWidth / 2 ? "left" : "right";
    const snappedX = side === "left" ? pad : Math.max(pad, window.innerWidth - w - pad);
    const snappedY = Math.max(pad, Math.min(window.innerHeight - h - pad, curY));
    setPos({ x: snappedX, y: snappedY });

    try {
      const span = Math.max(1, window.innerHeight - h - pad * 2);
      window.localStorage.setItem(HELP_DOCK_KEY, JSON.stringify({ side, yRatio: (snappedY - pad) / span }));
    } catch {
      // ignora errores de almacenamiento privado
    }
  }

  const isLeft = pos ? pos.x < (typeof window !== "undefined" ? window.innerWidth / 2 : 500) : false;
  const isTop = pos ? pos.y < (typeof window !== "undefined" ? window.innerHeight / 2 : 400) : false;

  return (
    <div
      style={pos ? { left: pos.x, top: pos.y } : undefined}
      className={`fixed z-40 print:hidden ${
        pos ? "" : "bottom-24 right-4 sm:bottom-28"
      } ${dragging ? "" : "transition-[left,top] duration-300 ease-out"}`}
    >
      {menuOpen ? (
        <>
          <button
            type="button"
            aria-label="Cerrar menú de ayuda"
            className="fixed inset-0 cursor-default"
            onClick={() => setMenuOpen(false)}
          />
          <div
            role="menu"
            className={`absolute w-72 rounded-2xl border bg-card p-2 shadow-2xl ${
              isTop ? "top-14" : "bottom-14"
            } ${isLeft ? "left-0" : "right-0"}`}
          >
            {contextTour ? (
              <button
                role="menuitem"
                type="button"
                onClick={() => onStart(contextTour.id)}
                className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-muted"
              >
                <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" />
                <span>
                  <strong className="block text-sm">Tutorial de esta pantalla</strong>
                  <span className="text-xs text-muted-foreground">{contextTour.title}</span>
                </span>
              </button>
            ) : null}
            {welcomeTourId && tours.some((t) => t.id === welcomeTourId) && contextTour?.id !== welcomeTourId ? (
              <button
                role="menuitem"
                type="button"
                onClick={() => onStart(welcomeTourId)}
                className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-muted"
              >
                <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" />
                <span>
                  <strong className="block text-sm">Recorrido general</strong>
                  <span className="text-xs text-muted-foreground">{getTour(welcomeTourId)?.title}</span>
                </span>
              </button>
            ) : null}
            {helpPath ? (
              <Link
                role="menuitem"
                href={helpPath}
                onClick={() => setMenuOpen(false)}
                className="flex items-start gap-3 rounded-xl p-3 hover:bg-muted"
              >
                <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" />
                <span>
                  <strong className="block text-sm">Centro de ayuda</strong>
                  <span className="text-xs text-muted-foreground">Todos los tutoriales y preguntas frecuentes</span>
                </span>
              </Link>
            ) : null}
          </div>
        </>
      ) : null}

      <button
        ref={btnRef}
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        aria-expanded={menuOpen}
        aria-label="Ayuda y tutoriales (arrastra para mover por los bordes)"
        title="Clic para abrir ayuda · Arrastra para mover por los bordes"
        className={`relative inline-flex h-11 select-none touch-none items-center gap-1.5 rounded-full bg-primary pl-3 pr-4 text-sm font-bold text-primary-foreground shadow-xl transition-transform hover:bg-primary/90 ${
          dragging ? "scale-105 cursor-grabbing shadow-2xl" : "cursor-grab"
        }`}
      >
        <GripVertical className="h-3.5 w-3.5 opacity-60" />
        <HelpCircle className="h-4 w-4" />
        <span>Ayuda</span>
      </button>
    </div>
  );
}

// ───────────────────────────── Superposición con resaltado ─────────────────────────────

function TourOverlay({ tour, index, onPrev, onNext, onClose }: { tour: Tour; index: number; onPrev: () => void; onNext: () => void; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const step = tour.steps[index];
  const total = tour.steps.length;
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(220);
  const [vp, setVp] = useState({ w: 1024, h: 768 });
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Localiza (y espera, si hace falta) el elemento del paso; navega si el paso es de otra página
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let cleanup: (() => void) | undefined;
    setRect(null);

    if (step.path && step.path !== pathname) {
      router.push(step.path);
      return;
    }
    if (!step.target) return;

    let tries = 0;
    const find = () => {
      if (cancelled) return;
      let el: HTMLElement | null = null;
      try {
        el = document.querySelector<HTMLElement>(step.target!);
      } catch {
        el = null;
      }
      if (el) {
        const target = el;
        if (step.open) {
          const d = target.closest("details");
          if (d) d.open = true;
        }
        const small = window.innerWidth < 640;
        target.style.scrollMarginTop = "96px";
        window.setTimeout(() => {
          if (cancelled) return;
          const tall = target.getBoundingClientRect().height > window.innerHeight * 0.55;
          target.scrollIntoView({ block: small || tall ? "start" : "center", behavior: "smooth" });
        }, 60);
        const measure = () => {
          const r = target.getBoundingClientRect();
          setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
        };
        measure();
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
        ro?.observe(target);
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", measure, true);
        const iv = window.setInterval(measure, 300); // sigue el scroll suave y los cambios de diseño
        cleanup = () => {
          ro?.disconnect();
          window.removeEventListener("resize", measure);
          window.removeEventListener("scroll", measure, true);
          window.clearInterval(iv);
          target.style.scrollMarginTop = "";
        };
        return;
      }
      if (tries++ < 30) timer = window.setTimeout(find, 120); // la página aún carga
      // si no aparece, el paso se muestra centrado
    };
    find();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      cleanup?.();
    };
  }, [tour.id, index, pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (cardRef.current) setCardH(cardRef.current.getBoundingClientRect().height);
  }, [index, rect?.top, rect?.left]);

  // Foco y teclado
  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onNext();
      else if (e.key === "ArrowLeft" && index > 0) onPrev();
      else if (e.key === "Tab" && cardRef.current) {
        const f: HTMLElement[] = Array.from(cardRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (f.length === 0) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!cardRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onClose, onNext, onPrev]);

  // Posición de la tarjeta
  const mobile = vp.w < 640;
  const W = Math.min(352, vp.w - 24);
  let cardStyle: React.CSSProperties;
  if (mobile) {
    cardStyle = { left: 12, right: 12, bottom: 12 };
  } else if (!rect) {
    cardStyle = { width: W, left: Math.max(12, (vp.w - W) / 2), top: Math.max(12, (vp.h - cardH) / 2) };
  } else {
    const below = vp.h - (rect.top + rect.height);
    let top: number;
    if (below >= cardH + 28) top = rect.top + rect.height + 16;
    else if (rect.top >= cardH + 28) top = rect.top - cardH - 16;
    else top = Math.max(12, vp.h - cardH - 16); // sin hueco: se coloca al pie, sobre el elemento
    cardStyle = { width: W, top, left: Math.min(Math.max(12, rect.left), vp.w - W - 12) };
  }

  const pad = 8;
  const last = index === total - 1;

  return (
    <div className="print:hidden">
      {/* Captura clics para que el tutorial no dispare acciones por accidente */}
      <div className="fixed inset-0 z-[9998]" aria-hidden onClick={(e) => e.stopPropagation()} />
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[9998] rounded-xl transition-all duration-200"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.62), 0 0 0 3px hsl(var(--brand))",
          }}
        />
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[9998] bg-black/60" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="fixed z-[9999] rounded-2xl border bg-card p-4 text-card-foreground shadow-2xl"
        style={cardStyle}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {tour.title} · Paso {index + 1} de {total}
          </p>
          <button type="button" onClick={onClose} aria-label="Salir del tutorial" className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <h2 id="tour-title" className="font-display text-lg font-bold leading-snug">{step.title}</h2>
        <p id="tour-body" className="mt-1.5 text-[15px] leading-relaxed text-foreground/85">{step.body}</p>
        {step.target && !rect ? <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">Aún no hay nada que mostrar aquí; así lo verás cuando tengas datos.</p> : null}

        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={onClose} className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground">Salir</button>
          <div className="flex gap-2">
            {index > 0 ? (
              <button type="button" onClick={onPrev} className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted">
                <ArrowLeft className="h-4 w-4" /> Anterior
              </button>
            ) : null}
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className={cn("inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-bold", last ? "bg-brand text-brand-foreground hover:brightness-105" : "bg-primary text-primary-foreground hover:bg-primary/90")}
            >
              {last ? "Finalizar" : "Siguiente"} {last ? null : <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
