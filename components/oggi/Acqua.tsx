"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { impostaAcqua } from "@/app/(private)/oggi/actions";
import { BICCHIERE_ML, OBIETTIVO_ACQUA_ML } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Bottiglia da toccare: ogni tocco è un bicchiere da 250 ml.
export function Acqua({ oggi, mlIniziali }: { oggi: string; mlIniziali: number }) {
  const router = useRouter();
  const [ml, setMl] = useState(mlIniziali);
  const [errore, setErrore] = useState("");

  async function imposta(nuovi: number) {
    const valore = Math.max(0, Math.min(10000, nuovi));
    const prima = ml;
    setMl(valore);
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
      <button type="button" className={v.vetro} aria-label="Aggiungi un bicchiere d'acqua" onClick={() => imposta(ml + BICCHIERE_ML)}>
        <span className={v.acqua} style={{ height: `${quota * 100}%` }} />
        <span className={v.acquaTesto}>
          {ml}
          <small style={{ fontSize: 13 }}>ml</small>
        </span>
      </button>
      <div>
        <div className={s.valore} style={{ fontSize: 40 }}>
          {(ml / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} l
        </div>
        <p className={s.sotto}>
          di {OBIETTIVO_ACQUA_ML / 1000} l oggi · {mancanti ? `${mancanti} ${mancanti === 1 ? "bicchiere" : "bicchieri"} al traguardo` : "traguardo raggiunto"}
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
