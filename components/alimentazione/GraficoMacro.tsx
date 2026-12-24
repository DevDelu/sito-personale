"use client";

import Link from "next/link";
import { useState } from "react";
import { SegmentedPicker } from "@/components/ui/SegmentedControl";
import { indirizzoGiorno, mediaGiornate, nomeGiorno, quoteMacro, type Giornata } from "@/lib/alimentazione/giornate";
import type { MacroTotali } from "@/lib/alimentazione/types";
import s from "@/components/oggi/giornata.module.css";
import g from "./grafico-macro.module.css";

type Vista = "tutto" | "proteine" | "carboidrati" | "grassi";
const MACRO = [
  { chiave: "proteine", campo: "proteine_g", nome: "Proteine", colore: "var(--m-proteine)" },
  { chiave: "carboidrati", campo: "carboidrati_g", nome: "Carboidrati", colore: "var(--m-carboidrati)" },
  { chiave: "grassi", campo: "grassi_g", nome: "Grassi", colore: "var(--m-grassi)" },
] as const;

const n = (v: number) => Math.round(v).toLocaleString("it-IT");
const breve = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const giornoMese = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const data = (iso: string) => new Date(`${iso}T00:00:00Z`);

// Una colonna al giorno: alta quanto le kcal e divisa fra i tre macro, oppure i
// grammi di uno solo. Toccando una colonna si leggono i numeri di quel giorno.
export function GraficoMacro({
  settimana,
  mese,
  giorno,
  oggi,
  target,
}: {
  settimana: Giornata[];
  mese: Giornata[];
  giorno: string;
  oggi: string;
  target: MacroTotali | null;
}) {
  const [giorni, setGiorni] = useState<"7" | "30">("7");
  const [vista, setVista] = useState<Vista>("tutto");
  const [scelto, setScelto] = useState<string | null>(null);

  const elenco = giorni === "7" ? settimana : mese;
  const uno = MACRO.find((m) => m.chiave === vista);
  const campo = uno?.campo ?? "kcal";
  const unita = uno ? "g" : "kcal";
  const media = mediaGiornate(elenco);
  const quoteMedia = media && quoteMacro(media);
  const obiettivo = target?.[campo] ?? null;
  const massimo = Math.max(1, obiettivo ?? 0, ...elenco.map((x) => x[campo])) * 1.06;
  const sel = elenco.find((x) => x.data === scelto) ?? null;

  return (
    <section data-fb-area="alimentazione.overview.macro-trend" className={`${s.card} ${s.entra} ${g.card}`}>
      <div>
        <h2 className={s.cardTitolo}>Come stai mangiando</h2>
        <p className={s.cardSotto}>
          {media
            ? `Media al giorno, su ${media.giorni} ${media.giorni === 1 ? "giorno registrato" : "giorni registrati"}`
            : "Ancora nessun pasto in questo periodo"}
        </p>
      </div>

      {media && quoteMedia && (
        <dl className={g.medie}>
          <div>
            <dt>Calorie</dt>
            <dd>
              {n(media.kcal)} <small>kcal</small>
            </dd>
          </div>
          {MACRO.map((m) => (
            <div key={m.chiave}>
              <dt>
                <i style={{ background: m.colore }} aria-hidden="true" />
                {m.nome}
              </dt>
              <dd>
                {n(media[m.campo])} <small>g</small>
              </dd>
              <dd className={g.quota}>{Math.round(quoteMedia[m.chiave] * 100)}% delle kcal</dd>
            </div>
          ))}
        </dl>
      )}

      <div className={g.scelte}>
        <SegmentedPicker
          label="Periodo del grafico"
          value={giorni}
          onChange={(v) => {
            setGiorni(v);
            setScelto(null);
          }}
          items={[
            { value: "7", label: "7 giorni" },
            { value: "30", label: "30 giorni" },
          ]}
        />
        <SegmentedPicker
          label="Cosa mostrare"
          value={vista}
          onChange={setVista}
          items={[
            { value: "tutto", label: "Tutto" },
            { value: "proteine", label: "Prot." },
            { value: "carboidrati", label: "Carb." },
            { value: "grassi", label: "Grassi" },
          ]}
        />
      </div>

      <p className={g.lettura} aria-live="polite">
        {sel ? (
          <>
            <b>{nomeGiorno(sel.data, oggi)}</b>
            <span>
              {sel.registrata
                ? `${n(sel.kcal)} kcal · P ${n(sel.proteine_g)} g · C ${n(sel.carboidrati_g)} g · G ${n(sel.grassi_g)} g`
                : "Nessun pasto registrato"}
            </span>
            {sel.data !== giorno && (
              <Link prefetch={false} href={indirizzoGiorno(sel.data, oggi)}>
                {sel.registrata ? "Vedi cosa hai mangiato" : "Apri il giorno"}
              </Link>
            )}
          </>
        ) : (
          <span>{uno ? `Grammi di ${uno.nome.toLowerCase()} al giorno` : "Calorie al giorno, divise per macro"}. Tocca una colonna per i numeri.</span>
        )}
      </p>

      <div className={g.grafico} data-fitto={giorni === "30"} key={giorni}>
        {obiettivo !== null && (
          <div className={g.obiettivo} style={{ bottom: `${(obiettivo / massimo) * 100}%` }}>
            <span>
              obiettivo {n(obiettivo)} {unita}
            </span>
          </div>
        )}
        {elenco.map((x, i) => {
          const q = quoteMacro(x);
          const altezza = (x[campo] / massimo) * 100;
          return (
            <button
              key={x.data}
              type="button"
              className={g.colonna}
              aria-pressed={sel?.data === x.data}
              data-spenta={sel !== null && sel.data !== x.data}
              aria-label={`${nomeGiorno(x.data, oggi)}: ${x.registrata ? `${n(x[campo])} ${unita}` : "nessun pasto"}`}
              onClick={() => setScelto((v) => (v === x.data ? null : x.data))}
            >
              <span className={g.barra} style={{ height: `${altezza}%`, animationDelay: `${i * (giorni === "7" ? 40 : 10)}ms` }}>
                {uno ? (
                  <i style={{ flexGrow: 1, background: uno.colore }} />
                ) : q.proteine + q.carboidrati + q.grassi > 0 ? (
                  [...MACRO].reverse().map((m) => q[m.chiave] > 0 && <i key={m.chiave} style={{ flexGrow: q[m.chiave], background: m.colore }} />)
                ) : (
                  <i style={{ flexGrow: 1, background: "var(--lp-mute)" }} />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div className={g.asse} aria-hidden="true">
        {giorni === "7" ? (
          elenco.map((x) => (
            <span key={x.data} data-attivo={x.data === giorno}>
              {x.data === oggi ? "oggi" : breve.format(data(x.data))}
            </span>
          ))
        ) : (
          <>
            <span>{giornoMese.format(data(elenco[0].data))}</span>
            <span>{giornoMese.format(data(elenco[14].data))}</span>
            <span>{elenco[29].data === oggi ? "oggi" : giornoMese.format(data(elenco[29].data))}</span>
          </>
        )}
      </div>
    </section>
  );
}
