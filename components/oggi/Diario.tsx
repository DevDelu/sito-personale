"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties } from "react";
import { eliminaDiario, salvaDiario } from "@/app/(private)/oggi/actions";
import { tocca } from "@/lib/haptics";
import { UMORI, conteggiUmori, grigliaAnno, type VoceDiario } from "@/lib/oggi/vita";
import { Faccia } from "./Faccia";
import s from "./giornata.module.css";
import v from "./vita.module.css";

const giornoLungo = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const SCINTILLE = Array.from({ length: 8 }, (_, i) => i * 45);

// Prima com'è andata la giornata (qui porta la notifica delle 23), poi l'anno in
// pixel, in fondo quante giornate per ogni umore.
export function Diario({
  anno,
  oggi,
  voci,
  sceltoIniziale,
  statistiche,
}: {
  anno: number;
  oggi: string;
  voci: VoceDiario[];
  sceltoIniziale: string;
  statistiche: { serie: number; serieMassima: number; senzaSpese: number | null };
}) {
  const router = useRouter();
  const [scelto, setScelto] = useState(sceltoIniziale);
  const voce = voci.find((x) => x.data === scelto) ?? null;
  const [umore, setUmore] = useState<number | null>(voce?.umore ?? null);
  const [nota, setNota] = useState(voce?.nota ?? "");
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);
  // Cambia a ogni scelta: fa ripartire il salto della faccina e le scintille.
  const [festa, setFesta] = useState(0);
  const riquadro = useRef<HTMLElement>(null);
  const griglia = grigliaAnno(anno, voci, oggi);
  const conteggi = conteggiUmori(voci, anno);
  const segnati = Object.values(conteggi).reduce((a, b) => a + b, 0);
  const piuFrequente = Math.max(1, ...Object.values(conteggi));
  const notaCambiata = nota.trim() !== (voce?.nota ?? "");

  function scegli(data: string) {
    // Una nota scritta e non salvata non si perde passando a un altro giorno.
    if (notaCambiata && umore !== null) void salvaDiario(scelto, umore, nota).then(() => router.refresh());
    const x = voci.find((y) => y.data === data);
    setScelto(data);
    setUmore(x?.umore ?? null);
    setNota(x?.nota ?? "");
    setMsg("");
    setFesta(0);
    const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    riquadro.current?.scrollIntoView({ block: "center", behavior: calma ? "auto" : "smooth" });
  }

  async function salva(u: number, conFesta = false) {
    const prima = umore;
    setUmore(u);
    setMsg("");
    if (conFesta) {
      setFesta((n) => n + 1);
      tocca();
    }
    setInCorso(true);
    const r = await salvaDiario(scelto, u, nota).catch(() => ({ error: "Non sono riuscito a salvare, riprova." }));
    setInCorso(false);
    if (r.error) setUmore(prima);
    setMsg(r.error ?? "Salvato.");
    if (!r.error) router.refresh();
  }

  async function togli() {
    setInCorso(true);
    const r = await eliminaDiario(scelto).catch(() => ({ error: "Non sono riuscito a toglierla, riprova." }));
    setInCorso(false);
    if (!r.error) {
      setUmore(null);
      setNota("");
      setFesta(0);
      router.refresh();
    }
    setMsg(r.error ?? "Tolto.");
  }

  const colore = umore ? UMORI[umore - 1].colore : "var(--lp-mute)";
  return (
    <>
      <section
        ref={riquadro}
        id="giorno"
        data-fb-area="oggi.diario.giorno"
        className={`${s.card} ${s.entra} ${v.oggi}`}
        data-scelto={umore !== null}
        style={{ "--c": colore } as CSSProperties}
      >
        <h2 className={v.domanda}>
          {scelto === oggi ? "Com'è andata oggi?" : <span className="block first-letter:uppercase">{giornoLungo.format(new Date(`${scelto}T00:00:00Z`))}</span>}
        </h2>
        <p className={s.cardSotto}>{umore ? `Segnata: ${UMORI[umore - 1].etichetta.toLowerCase()}. Puoi sempre cambiarla.` : "Tocca la faccia giusta: si salva da sola."}</p>
        <div data-anima className={v.umori} role="group" aria-label="Com'è andata la giornata" data-scelto={umore !== null}>
          {UMORI.map((u) => (
            <button key={u.v} type="button" aria-disabled={inCorso} aria-pressed={umore === u.v} style={{ "--c": u.colore, "--i": u.v } as CSSProperties} onClick={() => !inCorso && salva(u.v, true)}>
              <span className={v.facciaPosto}>
                {/* La chiave nuova fa ripartire il salto. */}
                <span key={umore === u.v ? festa : 0} className={v.salto} data-festa={umore === u.v && festa > 0}>
                  <Faccia umore={u.v} viva />
                </span>
                {umore === u.v && festa > 0 && (
                  <span key={`s${festa}`} className={v.scintille} aria-hidden="true">
                    {SCINTILLE.map((a) => (
                      <i key={a} style={{ "--a": `${a}deg` } as CSSProperties} />
                    ))}
                  </span>
                )}
              </span>
              <span className={v.umoreNome}>{u.etichetta}</span>
            </button>
          ))}
        </div>
        <label className="mt-5 flex flex-col gap-1.5">
          <span className="text-[15px] font-medium">Cosa è successo, cosa ti porti dietro</span>
          <textarea className={v.campo} maxLength={2000} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Due righe, se ti va" />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={s.pulsante} style={{ marginTop: 0 }} disabled={inCorso || umore === null || !notaCambiata} onClick={() => umore && salva(umore)}>
            Salva la nota
          </button>
          {voce && (
            <button type="button" className={v.secondario} disabled={inCorso} onClick={togli}>
              Togli
            </button>
          )}
          <span role="status" className={s.sotto}>
            {msg || (nota.trim() && umore === null ? "Scegli prima com'è andata." : "")}
          </span>
        </div>
      </section>

      <section data-fb-area="oggi.diario.anno" className={`${s.card} ${s.entra}`} style={{ animationDelay: "80ms" }}>
        <h2 className={s.cardTitolo}>{anno} in pixel</h2>
        <p className={s.cardSotto} style={{ marginBottom: 14 }}>
          Un quadratino al giorno. Toccane uno per rivederlo o cambiarlo.
        </p>
        <div data-anima className={v.anno} role="grid" aria-label={`Umore del ${anno}, un quadrato al giorno`}>
          {griglia.map((m, i) => (
            <div key={m.nome} className={v.mese} role="row" style={{ "--i": i } as CSSProperties}>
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
                  style={g.voce ? { background: UMORI[g.voce.umore - 1].colore } : undefined}
                  aria-label={`${g.data}${g.voce ? `: ${UMORI[g.voce.umore - 1].etichetta}` : ""}`}
                  onClick={() => scegli(g.data)}
                />
              ))}
            </div>
          ))}
        </div>
      </section>

      <section data-fb-area="oggi.diario.conteggi" className={`${s.card} ${s.entra}`} style={{ animationDelay: "140ms" }}>
        <h2 className={s.cardTitolo}>Le tue giornate</h2>
        <p className={s.cardSotto}>{segnati === 0 ? `Nessuna segnata nel ${anno}, per ora.` : `${segnati} ${segnati === 1 ? "segnata" : "segnate"} nel ${anno}`}</p>
        <ul className={v.conteggi}>
          {[...UMORI].reverse().map((u) => (
            <li key={u.v} style={{ "--c": u.colore } as CSSProperties}>
              <Faccia umore={u.v} style={{ width: 34, height: 34 }} />
              <span>{u.etichetta}</span>
              <span className={s.barra} style={{ marginTop: 0 }} aria-hidden="true">
                <i style={{ width: `${(conteggi[u.v] / piuFrequente) * 100}%` }} />
              </span>
              <b>{conteggi[u.v]}</b>
            </li>
          ))}
        </ul>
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
        <div className={s.statistica} style={{ "--c": "var(--lp-green)", gridColumn: "1 / -1" } as CSSProperties}>
          <span>Giorni senza spese, questo mese</span>
          <b>{statistiche.senzaSpese ?? "—"}</b>
        </div>
      </section>
    </>
  );
}
