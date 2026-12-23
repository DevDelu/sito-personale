"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { eliminaDiario, salvaDiario } from "@/app/(private)/oggi/actions";
import { UMORI, conteggiUmori, grigliaAnno, type VoceDiario } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

const colore = (u: number) => UMORI.find((x) => x.v === u)?.colore;
const giornoLungo = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function Diario({
  anno,
  oggi,
  voci,
  sceltoIniziale,
  scrivi = false,
  statistiche,
}: {
  anno: number;
  oggi: string;
  voci: VoceDiario[];
  sceltoIniziale: string;
  // Dalla notifica delle 23: si parte dal riquadro in cui scrivere, non dall'anno.
  scrivi?: boolean;
  statistiche: { serie: number; serieMassima: number; senzaSpese: number | null };
}) {
  const router = useRouter();
  const [scelto, setScelto] = useState(sceltoIniziale);
  const voce = voci.find((x) => x.data === scelto) ?? null;
  const [umore, setUmore] = useState<number | null>(voce?.umore ?? null);
  const [nota, setNota] = useState(voce?.nota ?? "");
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);
  const riquadro = useRef<HTMLElement>(null);
  useEffect(() => {
    if (scrivi) riquadro.current?.scrollIntoView({ block: "center" });
  }, [scrivi]);
  const griglia = grigliaAnno(anno, voci, oggi);
  const conteggi = conteggiUmori(voci, anno);

  function scegli(data: string) {
    const x = voci.find((y) => y.data === data);
    setScelto(data);
    setUmore(x?.umore ?? null);
    setNota(x?.nota ?? "");
    setMsg("");
  }

  async function salva(u: number) {
    setUmore(u);
    setInCorso(true);
    const r = await salvaDiario(scelto, u, nota);
    setInCorso(false);
    setMsg(r.error ?? "Salvato.");
    if (!r.error) router.refresh();
  }

  return (
    <>
      <section data-fb-area="oggi.diario.anno" className={s.card}>
        <div className={v.anno} role="grid" aria-label={`Umore del ${anno}, un quadrato al giorno`}>
          {griglia.map((m) => (
            <div key={m.nome} className={v.mese} role="row">
              <span>{m.nome}</span>
              {m.giorni.map((g) => (
                <button
                  key={g.data}
                  type="button"
                  role="gridcell"
                  className={v.pixel}
                  disabled={g.futuro}
                  data-oggi={g.oggi}
                  data-scelto={g.data === scelto && !g.oggi}
                  style={g.voce ? { background: colore(g.voce.umore) } : undefined}
                  aria-label={`${g.data}${g.voce ? `: ${UMORI[g.voce.umore - 1].etichetta}` : ""}`}
                  onClick={() => scegli(g.data)}
                />
              ))}
            </div>
          ))}
        </div>
        <div className={v.legenda}>
          {UMORI.map((u) => (
            <span key={u.v}>
              <i style={{ background: u.colore }} />
              {u.etichetta} {conteggi[u.v]}
            </span>
          ))}
        </div>
      </section>

      <section ref={riquadro} data-fb-area="oggi.diario.giorno" className={s.card}>
        <span id="giorno" aria-hidden="true" />
        <h2 className={s.cardTitolo} style={{ fontSize: 22 }}>
          {scelto === oggi ? "Com'è andata oggi?" : <span className="first-letter:uppercase">{giornoLungo.format(new Date(`${scelto}T00:00:00Z`))}</span>}
        </h2>
        <p className={s.cardSotto} style={{ marginBottom: 12 }}>
          {voce ? `Segnato: ${UMORI[voce.umore - 1].etichetta}.` : "Non ancora segnato."} Tocca un colore per salvarlo.
        </p>
        <div className={v.umori}>
          {UMORI.map((u) => (
            <button
              key={u.v}
              type="button"
              disabled={inCorso}
              aria-pressed={umore === u.v}
              style={{ "--c": u.colore, color: u.v === 3 ? "#14162b" : undefined } as CSSProperties}
              onClick={() => salva(u.v)}
            >
              {u.etichetta}
            </button>
          ))}
        </div>
        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-[15px] font-medium">Due righe sulla giornata (facoltativo)</span>
          <textarea className={v.campo} maxLength={2000} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Cosa è successo, cosa ti porti dietro" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={s.pulsante} style={{ marginTop: 0 }} disabled={inCorso || umore === null} onClick={() => umore && salva(umore)}>
            Salva la nota
          </button>
          {voce && (
            <button
              type="button"
              className={v.secondario}
              disabled={inCorso}
              onClick={async () => {
                setInCorso(true);
                const r = await eliminaDiario(scelto);
                setInCorso(false);
                if (!r.error) {
                  setUmore(null);
                  setNota("");
                  router.refresh();
                }
                setMsg(r.error ?? "Tolto.");
              }}
            >
              Togli
            </button>
          )}
        </div>
        {msg && (
          <p role="status" className={s.sotto} style={{ marginTop: 8 }}>
            {msg}
          </p>
        )}
      </section>

      <section data-fb-area="oggi.diario.serie" className={s.statistiche} style={{ marginTop: 0 }}>
        <div className={s.statistica} style={{ "--c": "var(--lp-orange)" } as CSSProperties}>
          <span>Serie di oggi</span>
          <b>{statistiche.serie} {statistiche.serie === 1 ? "giorno" : "giorni"}</b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
          <span>Serie più lunga</span>
          <b>{statistiche.serieMassima} {statistiche.serieMassima === 1 ? "giorno" : "giorni"}</b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-green)" } as CSSProperties}>
          <span>Giorni senza spese, questo mese</span>
          <b>{statistiche.senzaSpese ?? "—"}</b>
        </div>
        <div className={s.statistica} style={{ "--c": "var(--lp-blue)" } as CSSProperties}>
          <span>Giorni segnati nel {anno}</span>
          <b>{Object.values(conteggi).reduce((a, b) => a + b, 0)}</b>
        </div>
      </section>
    </>
  );
}
