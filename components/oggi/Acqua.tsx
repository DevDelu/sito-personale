"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { impostaAcqua } from "@/app/(private)/oggi/actions";
import { BICCHIERE_ML, OBIETTIVO_ACQUA_ML } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Bicchiere da toccare: ogni tocco aggiunge 250 ml e il livello sale fino al traguardo del giorno.
export function Acqua({ oggi, mlIniziali }: { oggi: string; mlIniziali: number }) {
  const router = useRouter();
  const [ml, setMl] = useState(mlIniziali);
  const [errore, setErrore] = useState("");
  const [gocce, setGocce] = useState(0);

  async function imposta(nuovi: number) {
    const valore = Math.max(0, Math.min(10000, nuovi));
    const prima = ml;
    setMl(valore);
    if (valore > prima) setGocce((n) => n + 1);
    const r = await impostaAcqua(oggi, valore);
    if (r.error) {
      setMl(prima);
      setErrore(r.error);
    } else {
      setErrore("");
      router.refresh();
    }
  }

  const quota = Math.min(1, ml / OBIETTIVO_ACQUA_ML);
  const mancanti = Math.max(0, Math.ceil((OBIETTIVO_ACQUA_ML - ml) / BICCHIERE_ML));
  return (
    <div className={v.bottiglia}>
      <button type="button" className={v.bicchiere} aria-label="Aggiungi un bicchiere d'acqua" onClick={() => imposta(ml + BICCHIERE_ML)}>
        <svg viewBox="0 0 120 170" aria-hidden="true">
          <defs>
            <clipPath id="acqua-interno">
              <path d="M13 10H107L96 152Q95 160 87 160H33Q25 160 24 152Z" />
            </clipPath>
            <linearGradient id="acqua-colore" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#dcebee" />
              <stop offset="1" stopColor="#9fc0c8" />
            </linearGradient>
          </defs>
          <path d="M13 10H107L96 152Q95 160 87 160H33Q25 160 24 152Z" className={v.vetroFondo} />
          <g clipPath="url(#acqua-interno)">
            {/* Pieno = 14 (sotto l'orlo), vuoto = 162 (sotto il fondo). */}
            <g className={v.livello} style={{ transform: `translateY(${162 - quota * 138}px)` }}>
              <path className={v.onda} d="M-120 4Q-105 -3 -90 4T-60 4 -30 4 0 4 30 4 60 4 90 4 120 4 150 4 180 4 210 4 240 4V180H-120Z" fill="url(#acqua-colore)" />
            </g>
          </g>
          <path d="M22 22L31 146" className={v.riflesso} />
          <path d="M8 6H112L99 153Q98 164 87 164H33Q22 164 21 153Z" className={v.vetroBordo} />
        </svg>
        {gocce > 0 && <span key={gocce} className={v.goccia} aria-hidden="true" />}
        {/* Sull'acqua, chiara in entrambi i temi, il testo è scuro; a metà altezza il numero sale per non stare a cavallo dell'onda. */}
        <span className={v.acquaTesto} style={quota >= 0.7 ? { color: "#1d1512" } : quota >= 0.55 ? { translate: "0 -14px" } : undefined}>
          {Math.round(ml / BICCHIERE_ML)}
          <small style={{ fontSize: 13, color: quota >= 0.45 ? "#1d1512" : undefined }}>{Math.round(ml / BICCHIERE_ML) === 1 ? "bicchiere" : "bicchieri"}</small>
        </span>
      </button>
      <div>
        <div className={s.valore} style={{ fontSize: 40 }}>
          {(ml / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })}
          {/* Per esteso e con la maiuscola: la "l" del serif di sistema sembra un 1. */}
          <small style={{ fontSize: 20, marginLeft: 6 }}>{ml === 1000 ? "Litro" : "Litri"}</small>
        </div>
        <p className={s.sotto}>
          di {OBIETTIVO_ACQUA_ML / 1000} litri oggi · {mancanti ? `${mancanti} ${mancanti === 1 ? "bicchiere" : "bicchieri"} al traguardo` : "traguardo raggiunto"}
        </p>
        <div className={s.barra} style={{ "--c": "var(--lp-sky)", margin: "10px 0" } as React.CSSProperties}>
          <i style={{ width: `${Math.max(2, quota * 100)}%` }} />
        </div>
        <div className="flex gap-2">
          <button type="button" className={v.secondario} aria-label="Togli un bicchiere" disabled={ml === 0} onClick={() => imposta(ml - BICCHIERE_ML)}>
            <Minus size={18} aria-hidden="true" />
          </button>
          <button type="button" className={v.secondario} onClick={() => imposta(ml + BICCHIERE_ML)}>
            <Plus size={18} aria-hidden="true" /> Bicchiere
          </button>
        </div>
        {errore && (
          <p role="status" className={s.sotto} style={{ marginTop: 6 }}>
            {errore}
          </p>
        )}
      </div>
    </div>
  );
}
