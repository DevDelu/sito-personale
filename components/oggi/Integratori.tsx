"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { impostaIntegratore } from "@/app/(private)/oggi/actions";
import { INTEGRATORI, statoIntegratori, type IntegratoreId, type Presi } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

// Barattolo, flacone e bustina: forma e tappo disegnati qui, colore del contenuto.
const DISEGNI: Record<IntegratoreId, { colore: string; forma: string; tappo: string }> = {
  vitamine: {
    colore: "#e3c284",
    forma: "M20 34H80Q92 34 92 46V110Q92 124 78 124H22Q8 124 8 110V46Q8 34 20 34Z",
    tappo: "M18 12H82Q86 12 86 16V30H14V16Q14 12 18 12Z",
  },
  magnesio: {
    colore: "#cda6ba",
    forma: "M32 30H68Q84 34 84 50V112Q84 124 72 124H28Q16 124 16 112V50Q16 34 32 30Z",
    tappo: "M32 8H68Q72 8 72 12V26H28V12Q28 8 32 8Z",
  },
  massigen: {
    colore: "#e3a07c",
    forma: "M14 26H86V124H14Z",
    tappo: "M14 26V12L20 8L26 12L32 8L38 12L44 8L50 12L56 8L62 12L68 8L74 12L80 8L86 12V26Z",
  },
};

// Un tocco riempie, un altro annulla. Sotto, cosa manca oggi e gli ultimi 7 giorni
// (`settimana` arriva già calcolata, l'ultimo è oggi).
export function Integratori({ oggi, settimana }: { oggi: string; settimana: { lettera: string; presi: Presi }[] }) {
  const router = useRouter();
  const [presi, setPresi] = useState<Presi>(settimana.at(-1)!.presi);
  const [inCorso, setInCorso] = useState<IntegratoreId[]>([]);
  const [errore, setErrore] = useState("");
  const stato = statoIntegratori(presi);

  async function tocca(id: IntegratoreId) {
    if (inCorso.includes(id)) return;
    const nuovo = !presi[id];
    setPresi((p) => ({ ...p, [id]: nuovo }));
    setInCorso((x) => [...x, id]);
    setErrore("");
    let motivo = "";
    try {
      motivo = (await impostaIntegratore(oggi, id, nuovo)).error ?? "";
    } catch {
      motivo = "Non salvato, riprova.";
    }
    setInCorso((x) => x.filter((y) => y !== id));
    if (motivo) {
      setPresi((p) => ({ ...p, [id]: !nuovo }));
      setErrore(motivo);
    } else {
      router.refresh();
    }
  }

  return (
    <>
      <div className={v.integratori}>
        {INTEGRATORI.map((i) => {
          const d = DISEGNI[i.id];
          const quando = i.id === "magnesio" && stato.saltaMagnesio ? "Oggi saltalo" : i.quando;
          return (
            <button key={i.id} type="button" aria-pressed={presi[i.id]} aria-label={`${i.nome}, 1 ${i.dose}, ${quando.toLowerCase()}`} onClick={() => void tocca(i.id)}>
              <span className={v.flacone}>
                <svg viewBox="0 0 100 130" aria-hidden="true">
                  <clipPath id={`integratore-${i.id}`}>
                    <path d={d.forma} />
                  </clipPath>
                  <path d={d.forma} className={v.vetroFondo} />
                  <g clipPath={`url(#integratore-${i.id})`}>
                    <g className={v.livello} style={{ transform: `translateY(${presi[i.id] ? 42 : 134}px)` }}>
                      <path d="M0 4Q25 2 50 -4Q75 2 100 4V120H0Z" fill={d.colore} />
                    </g>
                  </g>
                  <path d={d.forma} className={v.vetroBordo} />
                  <path d={d.tappo} fill={d.colore} className={v.flaconeTappo} />
                </svg>
                <span className={v.flaconeTesto} style={{ color: presi[i.id] ? "#1d1512" : undefined }}>
                  1<small>{i.dose}</small>
                </span>
              </span>
              <b>{i.nome}</b>
              <small>{quando}</small>
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className={v.integratoriStato}>
        <div className={s.valore} style={{ fontSize: 24 }}>
          {stato.titolo}
        </div>
        <p className={s.sotto}>{errore || stato.testo}</p>
      </div>

      <div className={v.integratoriSettimana}>
        <div aria-hidden="true">
          <span>7 giorni</span>
          {settimana.map((g, n) => (
            <span key={n} data-oggi={n === settimana.length - 1}>
              {g.lettera}
            </span>
          ))}
        </div>
        {INTEGRATORI.map((i) => {
          const giorni = settimana.map((g, n) => (n === settimana.length - 1 ? presi[i.id] : g.presi[i.id]));
          return (
            <div key={i.id} role="img" aria-label={`${i.nome}: ${giorni.filter(Boolean).length} giorni su 7`} style={{ "--c": DISEGNI[i.id].colore } as CSSProperties}>
              <span>{i.nome}</span>
              {giorni.map((preso, n) => (
                <i key={n} data-stato={preso ? "preso" : i.aBisogno ? "no" : "manca"} data-oggi={n === giorni.length - 1} />
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
