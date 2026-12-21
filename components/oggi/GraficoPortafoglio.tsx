"use client";

import { useId, useState, type PointerEvent } from "react";
import s from "./giornata.module.css";

const euro0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const giorno = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const L = 320;
const A = 120;

// Andamento del portafoglio: si scorre col dito (o col mouse) per leggere il
// valore di un giorno. Il valore grande in alto segue il dito.
export function GraficoPortafoglio({ storico, valoreAttuale }: { storico: { data: string; totale: number }[]; valoreAttuale: number }) {
  const id = useId();
  const [scelto, setScelto] = useState<number | null>(null);

  if (storico.length < 2) {
    return (
      <>
        <div className={s.valore} style={{ fontSize: 44 }}>
          <span className="importo">{euro0.format(valoreAttuale)}</span>
        </div>
        <p className={s.sotto}>Lo storico comparirà dopo qualche giorno di prezzi.</p>
      </>
    );
  }

  const valori = storico.map((p) => p.totale);
  const min = Math.min(...valori);
  const max = Math.max(...valori);
  const span = max - min || 1;
  const x = (i: number) => (i / (storico.length - 1)) * L;
  const y = (v: number) => A - 8 - ((v - min) / span) * (A - 16);
  const linea = storico.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.totale).toFixed(1)}`).join("");
  const area = `${linea}L${L} ${A}L0 ${A}Z`;

  const i = scelto ?? storico.length - 1;
  const punto = storico[i];
  const variazione = storico[0].totale > 0 ? (punto.totale / storico[0].totale - 1) * 100 : null;

  function segui(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setScelto(Math.round(rel * (storico.length - 1)));
  }

  return (
    <>
      <div className={s.sotto} aria-live="polite">
        {scelto === null ? "Oggi" : giorno.format(new Date(`${punto.data}T00:00:00Z`))}
        {variazione !== null && (
          <span className={variazione >= 0 ? s.su : s.giu} style={{ marginLeft: 8 }}>
            {variazione >= 0 ? "+" : "−"}
            {Math.abs(variazione).toLocaleString("it-IT", { maximumFractionDigits: 1 })}% in 3 mesi
          </span>
        )}
      </div>
      <div className={s.valore} style={{ fontSize: 44 }}>
        <span className="importo">{euro0.format(scelto === null ? valoreAttuale : punto.totale)}</span>
      </div>
      <svg
        className={s.grafico}
        viewBox={`0 0 ${L} ${A}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Andamento del portafoglio negli ultimi 3 mesi"
        onPointerMove={segui}
        onPointerDown={segui}
        onPointerLeave={() => setScelto(null)}
      >
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--lp-violet)" stopOpacity=".35" />
            <stop offset="1" stopColor="var(--lp-violet)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${id}-g)`} />
        <path d={linea} fill="none" stroke="var(--lp-violet)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {scelto !== null && (
          <line x1={x(i)} x2={x(i)} y1="0" y2={A} stroke="var(--lp-mute)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
    </>
  );
}
