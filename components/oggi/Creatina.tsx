"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Undo2 } from "lucide-react";
import { impostaCreatina } from "@/app/(private)/oggi/actions";
import { DOSE_CREATINA_G } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Barattolo da toccare: la dose è una sola al giorno, quindi un tocco lo riempie
// e un secondo tocco non aggiunge niente (si torna indietro solo con Annulla).
export function Creatina({ oggi, grammiIniziali, giorniPresi }: { oggi: string; grammiIniziali: number; giorniPresi: number }) {
  const router = useRouter();
  const [grammi, setGrammi] = useState(grammiIniziali);
  const [errore, setErrore] = useState("");
  const [inCorso, avvia] = useTransition();
  const presa = grammi >= DOSE_CREATINA_G;

  function imposta(nuovi: number) {
    if (inCorso) return;
    const prima = grammi;
    setGrammi(nuovi);
    setErrore("");
    avvia(async () => {
      try {
        const r = await impostaCreatina(oggi, nuovi);
        if (!r.error) return router.refresh();
        setErrore(r.error);
      } catch {
        setErrore("Non salvata, riprova.");
      }
      setGrammi(prima);
    });
  }

  const quota = Math.min(1, grammi / DOSE_CREATINA_G);
  return (
    <div className={v.bottiglia}>
      <button
        type="button"
        className={v.bicchiere}
        aria-label={presa ? "Creatina di oggi presa" : `Segna ${DOSE_CREATINA_G} grammi di creatina`}
        aria-disabled={presa}
        onClick={() => !presa && imposta(DOSE_CREATINA_G)}
      >
        <svg viewBox="0 0 120 170" aria-hidden="true">
          <defs>
            <clipPath id="creatina-interno">
              <path d="M26 42H94Q106 42 106 56V146Q106 160 92 160H28Q14 160 14 146V56Q14 42 26 42Z" />
            </clipPath>
            <linearGradient id="creatina-colore" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f3e7da" />
              <stop offset="1" stopColor="#d3b49c" />
            </linearGradient>
          </defs>
          <path d="M26 42H94Q106 42 106 56V146Q106 160 92 160H28Q14 160 14 146V56Q14 42 26 42Z" className={v.vetroFondo} />
          <g clipPath="url(#creatina-interno)">
            {/* Pieno = 62 (sotto la spalla), vuoto = 172 (sotto il fondo). La polvere fa un mucchietto, non un'onda. */}
            <g className={v.livello} style={{ transform: `translateY(${172 - quota * 110}px)` }}>
              <path d="M0 6Q30 4 60 -6Q90 4 120 6V130H0Z" fill="url(#creatina-colore)" />
            </g>
          </g>
          <path d="M25 62V136" className={v.riflesso} />
          <path d="M26 40H94Q108 40 108 56V146Q108 163 92 163H28Q12 163 12 146V56Q12 40 26 40Z" className={v.vetroBordo} />
          <rect x="20" y="14" width="80" height="24" rx="7" className={v.tappo} />
        </svg>
        <span className={v.acquaTesto} style={{ paddingTop: 34, color: presa ? "#1d1512" : undefined }}>
          {grammi}
          <small style={{ fontSize: 13 }}>grammi</small>
        </span>
      </button>
      <div>
        <div className={s.valore} style={{ fontSize: presa ? 40 : 28 }} aria-live="polite">
          {presa ? "Presa" : "Da prendere"}
        </div>
        <p className={s.sotto} style={{ marginBottom: 10 }}>
          {giorniPresi === 1 ? "1 giorno" : `${giorniPresi} giorni`} su 7 nell&apos;ultima settimana
        </p>
        {presa ? (
          <button type="button" className={v.secondario} disabled={inCorso} onClick={() => imposta(0)}>
            <Undo2 size={18} aria-hidden="true" /> Annulla
          </button>
        ) : (
          <button type="button" className={v.secondario} disabled={inCorso} onClick={() => imposta(DOSE_CREATINA_G)}>
            <Check size={18} aria-hidden="true" /> Presa
          </button>
        )}
        {errore && (
          <p role="status" className={s.sotto} style={{ marginTop: 6 }}>
            {errore}
          </p>
        )}
      </div>
    </div>
  );
}
