/**
 * Fondo ambiental sutil (portal del cliente y panel de administración):
 * - 6 aviones pasando intercalados de 2 en 2 (3 izq→der y 3 der→izq) para que siempre haya movimiento.
 * - 3 bandadas de aves planeando en ambos sentidos.
 * - Mar sutil en la parte inferior con olas y barco carguero navegando.
 * 100% CSS, sin impacto en rendimiento y respeta `prefers-reduced-motion`.
 */

function PlaneSvg({ reverse = false, className }: { reverse?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 180 56"
      fill="none"
      className={`${reverse ? "-scale-x-100" : ""} ${className ?? "h-10 w-32 text-primary/25"}`}
    >
      <path d="M4 30 H58" stroke="hsl(var(--brand))" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 6" opacity="0.65" />
      <path d="M18 37 H52" stroke="hsl(var(--brand))" strokeWidth="1.4" strokeLinecap="round" opacity="0.4" />
      <g transform="translate(62 8) rotate(-4)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path
          d="M6 20 C24 12 66 10 100 17 C108 19 108 23 100 25 C66 32 24 30 6 20 Z"
          fill="hsl(var(--card))"
          fillOpacity="0.85"
        />
        <path d="M52 15 L34 -2 L48 -2 L72 14 Z" fill="hsl(var(--brand))" fillOpacity="0.35" />
        <path d="M52 26 L36 42 L50 42 L72 27 Z" fill="hsl(var(--brand))" fillOpacity="0.25" />
        <path d="M14 18 L4 5 L15 5 L28 16 Z" fill="hsl(var(--card))" fillOpacity="0.85" />
      </g>
    </svg>
  );
}

// 6 aviones en 3 parejas intercaladas (cada pareja cruza en sentidos opuestos con desfases escalonados)
const PLANES: {
  top: string;
  reverse?: boolean;
  duration: string;
  delay: string;
  size: string;
}[] = [
  // Pareja 1 (arriba)
  { top: "top-[8%]", duration: "24s", delay: "0s", size: "h-11 w-36 text-primary/25 sm:h-12 sm:w-40" },
  { top: "top-[15%]", reverse: true, duration: "26s", delay: "-4s", size: "h-9 w-32 text-primary/22 sm:h-10 sm:w-36" },
  // Pareja 2 (zona media-alta)
  { top: "top-[27%]", duration: "28s", delay: "-9s", size: "h-9 w-32 text-primary/20 sm:h-10 sm:w-36" },
  { top: "top-[36%]", reverse: true, duration: "25s", delay: "-13s", size: "h-10 w-34 text-primary/22 sm:h-11 sm:w-38" },
  // Pareja 3 (zona media-baja)
  { top: "top-[50%]", duration: "30s", delay: "-18s", size: "h-8 w-28 text-primary/18 sm:h-9 sm:w-32" },
  { top: "top-[61%]", reverse: true, duration: "27s", delay: "-21s", size: "h-9 w-32 text-primary/20 sm:h-10 sm:w-36" },
];

export function PortalAmbientBackdrop({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none print:hidden ${subtle ? "opacity-75" : ""}`}
    >
      {/* ── Ruta aérea superior ── */}
      <div className="absolute inset-x-0 top-[9%] h-24">
        <svg viewBox="0 0 1440 96" fill="none" className="h-full w-full opacity-30" preserveAspectRatio="none">
          <path
            d="M0 54 Q 360 22, 720 48 T 1440 38"
            stroke="hsl(var(--brand))"
            strokeWidth="1.25"
            strokeDasharray="6 10"
            className="logistics-route"
          />
        </svg>
      </div>

      {/* ── 6 aviones intercalados (2 en móvil para máxima fluidez, 6 en escritorio) ── */}
      {PLANES.map((p, i) => (
        <div key={i} className={`absolute inset-x-0 ${p.top} h-16 ${i >= 2 ? "hidden md:block" : ""}`}>
          <div
            className={`${p.reverse ? "ambient-plane-reverse" : "ambient-plane-track"} absolute left-0 top-1 flex items-center`}
            style={{ animationDuration: p.duration, animationDelay: p.delay }}
          >
            <PlaneSvg reverse={p.reverse} className={p.size} />
          </div>
        </div>
      ))}

      {/* ── Bandada 1 de aves (derecha → izquierda sobre el mar) ── */}
      <div className="absolute inset-x-0 bottom-28 h-20 sm:bottom-36">
        <div className="ambient-birds-track absolute left-0 top-2" style={{ animationDuration: "28s", animationDelay: "-4s" }}>
          <svg viewBox="0 0 160 56" fill="none" className="h-12 w-36 text-primary/35 sm:h-14 sm:w-40">
            <g className="ambient-bird-flap">
              <path d="M10 24 Q 18 14, 26 24 Q 34 14, 42 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "0.4s" }}>
              <path d="M52 14 Q 59 6, 66 14 Q 73 6, 80 14" stroke="hsl(var(--brand))" strokeWidth="1.7" strokeLinecap="round" opacity="0.85" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "0.85s" }}>
              <path d="M92 30 Q 98 22, 104 30 Q 110 22, 116 30" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "1.2s" }}>
              <path d="M126 18 Q 131 11, 136 18 Q 141 11, 146 18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            </g>
          </svg>
        </div>
      </div>

      {/* ── Bandada 2 de aves (izquierda → derecha, altura media; solo escritorio) ── */}
      <div className="absolute inset-x-0 bottom-44 hidden h-20 md:block sm:bottom-52">
        <div className="ambient-birds-forward absolute left-0 top-2" style={{ animationDuration: "34s", animationDelay: "-14s" }}>
          <svg viewBox="0 0 150 52" fill="none" className="h-10 w-32 text-primary/30 sm:h-12 sm:w-36">
            <g className="ambient-bird-flap" style={{ animationDelay: "0.2s" }}>
              <path d="M12 20 Q 19 11, 26 20 Q 33 11, 40 20" stroke="hsl(var(--brand))" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "0.65s" }}>
              <path d="M54 30 Q 60 22, 66 30 Q 72 22, 78 30" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "1.1s" }}>
              <path d="M92 14 Q 98 7, 104 14 Q 110 7, 116 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
            </g>
          </svg>
        </div>
      </div>

      {/* ── Bandada 3 de aves (derecha → izquierda, más altas y pequeñas; solo escritorio) ── */}
      <div className="absolute inset-x-0 top-[42%] hidden h-16 md:block">
        <div className="ambient-birds-track absolute left-0 top-1" style={{ animationDuration: "36s", animationDelay: "-22s" }}>
          <svg viewBox="0 0 120 40" fill="none" className="h-8 w-24 text-primary/25 sm:h-9 sm:w-28">
            <g className="ambient-bird-flap">
              <path d="M8 18 Q 14 11, 20 18 Q 26 11, 32 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "0.5s" }}>
              <path d="M44 10 Q 49 4, 54 10 Q 59 4, 64 10" stroke="hsl(var(--brand))" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
            </g>
            <g className="ambient-bird-flap" style={{ animationDelay: "0.95s" }}>
              <path d="M76 22 Q 81 16, 86 22 Q 91 16, 96 22" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            </g>
          </svg>
        </div>
      </div>

      {/* ── Mar inferior y barco carguero avanzando ── */}
      <div className="absolute inset-x-0 bottom-0 h-36 sm:h-44">
        {/* Ola trasera */}
        <div className="ambient-wave-slow absolute inset-x-0 bottom-4 h-24 w-[200%]">
          <svg viewBox="0 0 1440 120" fill="none" className="h-full w-full" preserveAspectRatio="none">
            <path
              d="M0 48 C 120 18, 240 18, 360 48 C 480 78, 600 78, 720 48 C 840 18, 960 18, 1080 48 C 1200 78, 1320 78, 1440 48 L 1440 120 L 0 120 Z"
              fill="hsl(var(--accent) / 0.28)"
            />
          </svg>
        </div>

        {/* Barco carguero navegando de izquierda a derecha */}
        <div className="ambient-ship-track absolute bottom-7 left-0 sm:bottom-9">
          <div className="ambient-ship-bob">
            <svg viewBox="0 0 220 90" fill="none" className="h-16 w-40 text-primary/30 sm:h-20 sm:w-48">
              <path
                d="M16 58 H196 L180 78 H34 Z"
                fill="hsl(var(--card))"
                fillOpacity="0.9"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M26 68 H186" stroke="hsl(var(--brand))" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
              <rect x="34" y="40" width="26" height="18" rx="1.5" fill="hsl(var(--brand) / 0.28)" stroke="currentColor" strokeWidth="1.6" />
              <rect x="63" y="40" width="26" height="18" rx="1.5" fill="hsl(var(--card))" stroke="currentColor" strokeWidth="1.6" />
              <rect x="92" y="40" width="26" height="18" rx="1.5" fill="hsl(var(--accent) / 0.55)" stroke="currentColor" strokeWidth="1.6" />
              <rect x="48" y="23" width="26" height="17" rx="1.5" fill="hsl(var(--card))" stroke="currentColor" strokeWidth="1.6" />
              <rect x="77" y="23" width="26" height="17" rx="1.5" fill="hsl(var(--brand) / 0.45)" stroke="hsl(var(--brand))" strokeWidth="1.6" />
              <rect x="136" y="32" width="32" height="26" rx="1.5" fill="hsl(var(--card))" stroke="currentColor" strokeWidth="1.8" />
              <rect x="144" y="18" width="18" height="14" rx="1.5" fill="hsl(var(--card))" stroke="currentColor" strokeWidth="1.8" />
              <path d="M153 18 V8 M147 11 H159" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M2 78 H22" stroke="hsl(var(--brand))" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="5 5" opacity="0.5" />
            </svg>
          </div>
        </div>

        {/* Ola delantera */}
        <div className="ambient-wave-fast absolute inset-x-0 bottom-0 h-20 w-[200%]">
          <svg viewBox="0 0 1440 100" fill="none" className="h-full w-full" preserveAspectRatio="none">
            <path
              d="M0 44 C 180 76, 360 12, 540 44 C 720 76, 900 12, 1080 44 C 1260 76, 1350 28, 1440 44 L 1440 100 L 0 100 Z"
              fill="hsl(var(--brand) / 0.11)"
            />
            <path
              d="M0 44 C 180 76, 360 12, 540 44 C 720 76, 900 12, 1080 44 C 1260 76, 1350 28, 1440 44"
              stroke="hsl(var(--brand) / 0.25)"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
