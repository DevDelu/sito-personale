import type { Momento } from "@/lib/oggi/giornata";
import s from "./giornata.module.css";

// Paesaggio illustrato del hero: cielo, sole o luna, colline e alberi.
// I colori cambiano con il momento del giorno e con il tema dell'app: stanno in
// giornata.module.css (.hero[data-momento]), chiari col tema panna, scuri col nero.
const STELLE = Array.from({ length: 30 }, (_, i) => ({ x: (i * 137) % 1000, y: (i * 71) % 220, r: i % 3 ? 1.2 : 2 }));

export function Cielo({ momento }: { momento: Momento }) {
  const notte = momento === "notte";
  return (
    <svg className={s.scena} viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="lp-cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--s1)" }} />
          <stop offset="1" style={{ stopColor: "var(--s2)" }} />
        </linearGradient>
      </defs>
      <rect width="1000" height="600" fill="url(#lp-cielo)" />
      <g style={{ opacity: notte ? 1 : 0 }}>
        {STELLE.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="#fff" />
        ))}
      </g>
      {/* Su telefono si vede solo la fascia centrale (x 350-650 circa): nuvole e
          alberi stanno ai lati, lontano dal saluto e dal riassunto; sole e luna sono fuori dal disegno (.astro), nell'angolo in alto a destra. Di notte le nuvole quasi spariscono. */}
      <g fill="#fff" style={{ opacity: notte ? 0.12 : 0.6 }}>
        <ellipse cx="150" cy="70" rx="60" ry="14" />
        <ellipse cx="180" cy="60" rx="34" ry="16" />
        <ellipse cx="870" cy="150" rx="48" ry="11" />
      </g>
      <path d="M0 330C140 280 260 300 380 320S640 270 760 290 920 320 1000 300V600H0z" style={{ fill: "var(--h1)" }} />
      <path d="M0 380C120 350 230 390 360 380S600 340 720 365 900 400 1000 370V600H0z" style={{ fill: "var(--h2)" }} />
      <path d="M0 440C150 410 300 450 470 430S760 400 1000 430V600H0z" style={{ fill: "var(--h3)" }} />
      <path d="M0 520C200 495 380 530 560 512S860 490 1000 505V600H0z" style={{ fill: "var(--h4)" }} />
      <rect x="146" y="380" width="6" height="34" fill="#5a3b26" />
      <path d="M149 330l-22 58h44z" style={{ fill: "var(--h3)" }} opacity=".9" />
      <rect x="248" y="405" width="6" height="30" fill="#5a3b26" />
      <circle cx="251" cy="398" r="20" fill="#b8566c" opacity=".9" />
      <rect x="905" y="380" width="6" height="40" fill="#5a3b26" />
      <ellipse cx="908" cy="372" rx="16" ry="26" fill="#d98a4a" />
    </svg>
  );
}
