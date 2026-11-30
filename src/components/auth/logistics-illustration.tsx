/**
 * Ilustración minimalista de logística (barco con contenedores, avión, grúa y red global).
 * Dibujada con trazos finos: el color base lo da `currentColor` (clase text-*) y el acento dorado `--brand`.
 */
export function LogisticsIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 560" fill="none" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {/* Red global */}
      <g stroke="currentColor" strokeWidth="1.5" opacity="0.7">
        <circle cx="930" cy="250" r="190" />
        <ellipse cx="930" cy="250" rx="190" ry="70" />
        <ellipse cx="930" cy="250" rx="70" ry="190" />
        <path d="M740 250h380M930 60v380" />
      </g>
      <g stroke="hsl(var(--brand))" strokeWidth="2" opacity="0.9">
        <path d="M800 190 L880 150 L1000 215 L1060 175" className="logistics-route" />
        <circle cx="800" cy="190" r="6" fill="hsl(var(--brand))" className="logistics-node" />
        <circle cx="880" cy="150" r="6" fill="hsl(var(--brand))" className="logistics-node" style={{ animationDelay: "0.7s" }} />
        <circle cx="1000" cy="215" r="6" fill="hsl(var(--brand))" className="logistics-node" style={{ animationDelay: "1.4s" }} />
        <circle cx="1060" cy="175" r="6" fill="hsl(var(--brand))" className="logistics-node" style={{ animationDelay: "2.1s" }} />
      </g>

      {/* Avión */}
      <g className="logistics-plane">
        <g transform="translate(560 90) rotate(-12)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M0 20 C40 4 120 2 190 14 C205 17 205 25 190 28 C120 40 40 38 0 20 Z" />
          <path d="M95 14 L60 -34 L84 -34 L135 12 Z" />
          <path d="M95 30 L62 76 L86 76 L135 32 Z" />
          <path d="M12 18 L-6 -14 L14 -14 L40 14 Z" />
        </g>
        <g stroke="hsl(var(--brand))" strokeWidth="2" strokeLinecap="round" className="logistics-wind">
          <path d="M520 150 H470" />
          <path d="M540 168 H500" />
        </g>
      </g>

      {/* Grúa portuaria */}
      <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M190 470 V300 M250 470 V300 M190 300 H250" />
        <path d="M150 300 L330 260 M190 300 L240 220 L330 260" />
        <g className="logistics-crane-load">
          <path d="M320 262 V330" strokeDasharray="4 5" />
          <rect x="300" y="330" width="40" height="24" rx="2" stroke="hsl(var(--brand))" />
        </g>
      </g>

      {/* Barco con contenedores */}
      <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="logistics-ship">
        <path d="M330 470 H860 L820 520 H380 Z" />
        <rect x="360" y="420" width="64" height="50" />
        <rect x="430" y="420" width="64" height="50" />
        <rect x="500" y="420" width="64" height="50" />
        <rect x="395" y="372" width="64" height="48" />
        <rect x="465" y="372" width="64" height="48" stroke="hsl(var(--brand))" />
        <rect x="640" y="400" width="90" height="70" />
        <rect x="660" y="360" width="50" height="40" />
        <path d="M685 360 V332 M672 332 H698" />
      </g>

      {/* Mar y muelle */}
      <g stroke="currentColor" strokeWidth="1.5" opacity="0.6">
        <path d="M60 540 H1140" />
        <path d="M120 556 H320 M420 556 H760 M860 556 H1060" opacity="0.5" className="logistics-wave" />
      </g>
    </svg>
  );
}
