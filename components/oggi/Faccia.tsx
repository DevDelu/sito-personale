import type { CSSProperties } from "react";
import { UMORI } from "@/lib/oggi/vita";
import v from "./vita.module.css";

// Bocca per ogni umore, da 1 (dura) a 5 (ottima), su una tela 64×64.
const BOCCHE = ["M22 46Q32 36 42 46", "M23 44Q32 39 41 44", "M23 42H41", "M22 40Q32 49 42 40", "M20 38Q32 54 44 38Z"];

// Faccina dell'umore: si muove piano da sola (`viva`), sbatte gli occhi e cambia
// espressione col valore. Solo SVG e CSS, nessuna emoji: uguale su ogni telefono.
export function Faccia({ umore, viva = false, style }: { umore: number; viva?: boolean; style?: CSSProperties }) {
  const u = UMORI[umore - 1];
  return (
    <svg className={v.faccia} data-viva={viva} data-umore={umore} viewBox="0 0 64 64" aria-hidden="true" style={style}>
      <circle cx="32" cy="32" r="30" fill={u.colore} />
      <ellipse cx="24" cy="15" rx="10" ry="5" fill="#fff" opacity=".28" transform="rotate(-24 24 15)" />
      <g className={v.occhi} fill="#2a1216">
        <circle cx="23" cy="28" r="3.6" />
        <circle cx="41" cy="28" r="3.6" />
      </g>
      {umore === 1 && <path d="M16 23L26 19M48 23L38 19" stroke="#2a1216" strokeWidth="3" strokeLinecap="round" />}
      <path d={BOCCHE[umore - 1]} fill={umore === 5 ? "#2a1216" : "none"} stroke="#2a1216" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
