import type { Momento } from "@/lib/oggi/giornata";
import s from "./giornata.module.css";

// Paesaggio illustrato del hero: cielo, sole o luna, colline e una pala eolica.
// I colori cambiano con il momento del giorno (transizione CSS sui fill).
const CIELI: Record<
  Momento,
  { s1: string; s2: string; h1: string; h2: string; h3: string; h4: string; astro: string; astroY: number; stelle: number }
> = {
  alba: { s1: "#ffb48a", s2: "#ffe6bf", h1: "#f6cf8e", h2: "#a8d69a", h3: "#4fb28a", h4: "#3a6fd8", astro: "#fff2c2", astroY: 250, stelle: 0 },
  giorno: { s1: "#4f9df2", s2: "#a8d6ff", h1: "#f2c14e", h2: "#7cc576", h3: "#25a07a", h4: "#2a55d6", astro: "#fff6d0", astroY: 70, stelle: 0 },
  tramonto: { s1: "#ff7a5c", s2: "#ffc26b", h1: "#e9a04a", h2: "#73ab66", h3: "#2b8669", h4: "#3842b5", astro: "#ffe0a0", astroY: 200, stelle: 0 },
  notte: { s1: "#0c0508", s2: "#4a1626", h1: "#5a1f33", h2: "#3d1525", h3: "#2a0f1b", h4: "#17080e", astro: "#f6e7ec", astroY: 80, stelle: 1 },
};

const STELLE = Array.from({ length: 30 }, (_, i) => ({ x: (i * 137) % 1000, y: (i * 71) % 220, r: i % 3 ? 1.2 : 2 }));

export function Cielo({ momento }: { momento: Momento }) {
  const k = CIELI[momento];
  return (
    <svg className={s.scena} viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="lp-cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: k.s1 }} />
          <stop offset="1" style={{ stopColor: k.s2 }} />
        </linearGradient>
      </defs>
      <rect width="1000" height="600" fill="url(#lp-cielo)" />
      <g style={{ opacity: k.stelle }}>
        {STELLE.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#fff" />
        ))}
      </g>
      {/* Su telefono si vede solo la fascia centrale (x 350-650 circa): sole, nuvole e
          alberi stanno lì o ai lati, lontano dal saluto. Di notte le nuvole quasi spariscono. */}
      <circle cx="610" cy={k.astroY} r="40" style={{ fill: k.astro }} opacity=".95" />
      <g fill="#fff" style={{ opacity: k.stelle ? 0.12 : 0.6 }}>
        <ellipse cx="150" cy="70" rx="60" ry="14" />
        <ellipse cx="180" cy="60" rx="34" ry="16" />
        <ellipse cx="870" cy="150" rx="48" ry="11" />
      </g>
      <path d="M0 330C140 280 260 300 380 320S640 270 760 290 920 320 1000 300V600H0z" style={{ fill: k.h1 }} />
      <path d="M0 380C120 350 230 390 360 380S600 340 720 365 900 400 1000 370V600H0z" style={{ fill: k.h2 }} />
      <path d="M0 440C150 410 300 450 470 430S760 400 1000 430V600H0z" style={{ fill: k.h3 }} />
      <path d="M0 520C200 495 380 530 560 512S860 490 1000 505V600H0z" style={{ fill: k.h4 }} />
      <rect x="146" y="380" width="6" height="34" fill="#5a3b26" />
      <path d="M149 330l-22 58h44z" style={{ fill: k.h3 }} opacity=".9" />
      <rect x="248" y="405" width="6" height="30" fill="#5a3b26" />
      <circle cx="251" cy="398" r="20" fill="#6c4ff0" opacity=".9" />
      <rect x="905" y="380" width="6" height="40" fill="#5a3b26" />
      <ellipse cx="908" cy="372" rx="16" ry="26" fill="#f08a3c" />
      <g transform="translate(840 300)">
        <path d="M-5 0h10l4 90h-18z" fill="#fff" />
        <g className={s.pala}>
          {/* cerchio invisibile: centra il riquadro della rotazione sul mozzo */}
          <circle r="46" fill="none" />
          <path d="M0 0L-6 -46h12zM0 0L40 18 34 26zM0 0L-40 18-34 26z" fill="#fff" opacity=".95" />
        </g>
        <circle r="5" fill="#fff" />
      </g>
    </svg>
  );
}
