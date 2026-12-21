"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { Check, Flag, Plus, Trash2 } from "lucide-react";
import {
  aggiornaAccumulato,
  aggiungiTappa,
  completaObiettivo,
  creaObiettivo,
  eliminaObiettivo,
  segnaTappa,
  type DatiObiettivo,
} from "@/app/(private)/oggi/actions";
import { alMese, progresso, type Obiettivo } from "@/lib/oggi/vita";
import s from "./giornata.module.css";
import v from "./vita.module.css";

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const COLORI = ["var(--lp-blue)", "var(--lp-violet)", "var(--lp-green)", "var(--lp-orange)", "var(--lp-red)", "var(--lp-sky)"];

// Sentiero sulla montagna, dalla base alla vetta (coordinate del disegno 400x300).
const SENTIERO: [number, number][] = [
  [30, 285],
  [120, 262],
  [170, 228],
  [140, 196],
  [200, 168],
  [240, 130],
  [222, 100],
  [262, 62],
];
function puntoSul(t: number): [number, number] {
  const lunghezze = SENTIERO.slice(1).map((p, i) => Math.hypot(p[0] - SENTIERO[i][0], p[1] - SENTIERO[i][1]));
  let resto = Math.max(0, Math.min(1, t)) * lunghezze.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lunghezze.length; i++) {
    if (resto <= lunghezze[i]) {
      const k = lunghezze[i] ? resto / lunghezze[i] : 0;
      return [SENTIERO[i][0] + (SENTIERO[i + 1][0] - SENTIERO[i][0]) * k, SENTIERO[i][1] + (SENTIERO[i + 1][1] - SENTIERO[i][1]) * k];
    }
    resto -= lunghezze[i];
  }
  return SENTIERO[SENTIERO.length - 1];
}

function Montagna({ o }: { o: Obiettivo | null }) {
  const p = o ? progresso(o) : 0;
  const bandiere = o ? (o.tipo === "tappe" ? o.tappe.map((t, i) => ({ t: (i + 1) / o.tappe.length, fatta: t.fatta })) : [0.25, 0.5, 0.75, 1].map((t) => ({ t, fatta: p >= t }))) : [];
  const [ox, oy] = puntoSul(p);
  return (
    <svg className={v.montagna} viewBox="0 0 400 300" role="img" aria-label={o ? `${o.nome}: ${Math.round(p * 100)}% della salita` : "Montagna degli obiettivi"}>
      <defs>
        <linearGradient id="mt-cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a0f1b" />
          <stop offset="1" stopColor="#5a1f33" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#mt-cielo)" />
      <g fill="#fff" opacity=".9">
        <ellipse cx="70" cy="60" rx="34" ry="11" />
        <ellipse cx="92" cy="52" rx="20" ry="12" />
        <ellipse cx="335" cy="90" rx="26" ry="8" />
      </g>
      <path d="M-10 300L262 40 420 300z" fill="#3a3a42" />
      <path d="M262 40L420 300H300z" fill="#2a2a30" />
      <path d="M262 40l-26 26 14 6 12-12 12 12 14-6z" fill="#fff" />
      <path d="M-10 300c60-30 140-22 220-12s150 6 210-4V300z" fill="#1f1f24" />
      <polyline points={SENTIERO.map((x) => x.join(",")).join(" ")} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 6" strokeLinecap="round" />
      {bandiere.map((b, i) => {
        const [x, y] = puntoSul(b.t);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <line y2="-22" stroke="#3b2b1f" strokeWidth="2" />
            <path d="M0-22h16l-4 5 4 5H0z" fill={b.fatta ? "#1fa67a" : "#f2b33d"} />
          </g>
        );
      })}
      <g className={v.omino} style={{ transform: `translate(${ox}px, ${oy}px)` }}>
        <circle r="9" fill="#ec5a6a" stroke="#fff" strokeWidth="3" />
      </g>
    </svg>
  );
}

const NUOVO: DatiObiettivo = { nome: "", tipo: "tappe", target: null, scadenza: null, tappe: [] };

export function Obiettivi({ obiettivi, oggi }: { obiettivi: Obiettivo[]; oggi: string }) {
  const router = useRouter();
  const [sceltoId, setSceltoId] = useState(obiettivi.find((o) => !o.completato_il)?.id ?? obiettivi[0]?.id ?? null);
  const o = obiettivi.find((x) => x.id === sceltoId) ?? null;
  const [nuovaTappa, setNuovaTappa] = useState("");
  const [accumulato, setAccumulato] = useState("");
  const [d, setD] = useState<DatiObiettivo>(NUOVO);
  const [tappeTesto, setTappeTesto] = useState("");
  const [targetTesto, setTargetTesto] = useState("");
  const [msg, setMsg] = useState("");
  const [inCorso, setInCorso] = useState(false);

  async function esegui(fn: () => Promise<{ error?: string }>, ok = "") {
    setInCorso(true);
    const r = await fn();
    setInCorso(false);
    setMsg(r.error ?? ok);
    if (!r.error) router.refresh();
    return r;
  }

  const p = o ? progresso(o) : 0;
  const mensile = o ? alMese(o, oggi) : null;

  return (
    <>
      <section data-fb-area="oggi.obiettivi.montagna" className="contents">
        <Montagna o={o} />
      </section>

      {obiettivi.length > 0 && o && (
        <section data-fb-area="oggi.obiettivi.dettaglio" className={s.card}>
          <div className={v.chips}>
            {obiettivi.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={x.id === sceltoId}
                onClick={() => {
                  setSceltoId(x.id);
                  setAccumulato("");
                  setMsg("");
                }}
              >
                {x.nome}
              </button>
            ))}
          </div>
          <div className={v.riga}>
            <h2 className={s.cardTitolo}>{o.nome}</h2>
            <span className={v.percentuale}>{Math.round(p * 100)}%</span>
          </div>
          <div className={s.barra} style={{ "--c": "var(--lp-green)", margin: "10px 0 6px" } as CSSProperties}>
            <i style={{ width: `${Math.max(2, p * 100)}%` }} />
          </div>
          {o.tipo === "risparmio" ? (
            <>
              <p className={s.cardSotto}>
                <span className="importo">{euro.format(o.accumulato)}</span> di <span className="importo">{euro.format(o.target ?? 0)}</span>
                {mensile !== null && mensile > 0 && (
                  <>
                    {" "}
                    · <span className="importo">{euro.format(mensile)}</span> al mese per arrivarci entro la scadenza
                  </>
                )}
              </p>
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Number(accumulato.replace(",", "."));
                  if (Number.isFinite(n)) esegui(() => aggiornaAccumulato(o.id, o.accumulato + n), "Aggiunto al salvadanaio.").then(() => setAccumulato(""));
                }}
              >
                <input className={`${v.campo} importo`} inputMode="decimal" value={accumulato} onChange={(e) => setAccumulato(e.target.value)} placeholder="Metti da parte (€)" />
                <button type="submit" className={s.pulsante} style={{ marginTop: 0 }} disabled={inCorso || !accumulato.trim()}>
                  <Plus size={18} aria-hidden="true" /> Aggiungi
                </button>
              </form>
            </>
          ) : (
            <>
              <ul className="mt-2">
                {o.tappe.map((t) => (
                  <li key={t.id}>
                    <button type="button" className={v.spunta} aria-pressed={t.fatta} disabled={inCorso} onClick={() => esegui(() => segnaTappa(t.id, !t.fatta))}>
                      <span>{t.fatta && <Check size={16} aria-hidden="true" />}</span>
                      <span>{t.testo}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  esegui(() => aggiungiTappa(o.id, nuovaTappa)).then((r) => !r.error && setNuovaTappa(""));
                }}
              >
                <input className={v.campo} value={nuovaTappa} maxLength={120} onChange={(e) => setNuovaTappa(e.target.value)} placeholder="Nuova tappa" />
                <button type="submit" className={v.secondario} disabled={inCorso || !nuovaTappa.trim()} aria-label="Aggiungi la tappa">
                  <Plus size={18} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={v.secondario} disabled={inCorso} onClick={() => esegui(() => completaObiettivo(o.id, !o.completato_il, oggi), o.completato_il ? "" : "In vetta! 🎉")}>
              <Flag size={16} aria-hidden="true" /> {o.completato_il ? "Riapri" : "Raggiunto"}
            </button>
            <button
              type="button"
              className={v.secondario}
              style={{ color: "var(--lp-red)" }}
              disabled={inCorso}
              onClick={() => {
                if (window.confirm(`Eliminare l'obiettivo «${o.nome}» e le sue tappe?`)) esegui(() => eliminaObiettivo(o.id));
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Elimina
            </button>
          </div>
          {msg && (
            <p role="status" className={s.sotto} style={{ marginTop: 8 }}>
              {msg}
            </p>
          )}
        </section>
      )}

      {obiettivi.length > 0 && (
        <section data-fb-area="oggi.obiettivi.anno" className={s.card} style={{ "--c": "var(--lp-green)" } as CSSProperties}>
          <div className={s.cardTesta}>
            <span className={s.icona}>
              <Flag size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className={s.cardTitolo}>Traguardi</h2>
              <p className={s.cardSotto}>Una riga per obiettivo, tocca per aprirlo.</p>
            </div>
          </div>
          <ul className="flex flex-col gap-3">
            {obiettivi.map((x, i) => {
              const px = progresso(x);
              return (
                <li key={x.id}>
                  <button type="button" className="w-full text-left" onClick={() => setSceltoId(x.id)}>
                    <span className={v.riga}>
                      <span className="text-[16px] font-semibold">{x.nome}</span>
                      <span className="text-[15px] font-semibold tabular-nums">
                        {x.tipo === "tappe" ? `${x.tappe.filter((t) => t.fatta).length}/${x.tappe.length}` : `${Math.round(px * 100)}%`}
                      </span>
                    </span>
                    <span className={s.barra} style={{ "--c": COLORI[i % COLORI.length], marginTop: 6, display: "block" } as CSSProperties}>
                      <i style={{ width: `${Math.max(2, px * 100)}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section data-fb-area="oggi.obiettivi.nuovo" className={s.card}>
        <h2 className={s.cardTitolo} style={{ fontSize: 22 }}>
          {obiettivi.length ? "Nuovo obiettivo" : "Il primo obiettivo"}
        </h2>
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const dati: DatiObiettivo = {
              ...d,
              target: d.tipo === "risparmio" ? Number(targetTesto.replace(/\./g, "").replace(",", ".")) : null,
              tappe: d.tipo === "tappe" ? tappeTesto.split("\n") : [],
            };
            esegui(() => creaObiettivo(dati), "Obiettivo aggiunto.").then((r) => {
              if (!r.error) {
                setD(NUOVO);
                setTappeTesto("");
                setTargetTesto("");
              }
            });
          }}
        >
          <input className={v.campo} value={d.nome} maxLength={80} onChange={(e) => setD({ ...d, nome: e.target.value })} placeholder="Es. Vespa 125, Correre 5 km" />
          <div className={v.chips} style={{ marginBottom: 0 }}>
            <button type="button" aria-pressed={d.tipo === "tappe"} onClick={() => setD({ ...d, tipo: "tappe" })}>
              A tappe
            </button>
            <button type="button" aria-pressed={d.tipo === "risparmio"} onClick={() => setD({ ...d, tipo: "risparmio" })}>
              Salvadanaio
            </button>
          </div>
          {d.tipo === "tappe" ? (
            <textarea className={v.campo} value={tappeTesto} onChange={(e) => setTappeTesto(e.target.value)} placeholder={"Una tappa per riga\nScegli il modello\nProva su strada"} />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <input className={`${v.campo} importo`} inputMode="decimal" value={targetTesto} onChange={(e) => setTargetTesto(e.target.value)} placeholder="Cifra (€)" />
              <input className={v.campo} type="date" value={d.scadenza ?? ""} onChange={(e) => setD({ ...d, scadenza: e.target.value || null })} aria-label="Entro il" />
            </div>
          )}
          <button type="submit" className={s.pulsante} disabled={inCorso || !d.nome.trim()}>
            <Plus size={18} aria-hidden="true" /> Aggiungi l&apos;obiettivo
          </button>
        </form>
      </section>
    </>
  );
}
