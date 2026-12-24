"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CalendarDays } from "lucide-react";
import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { Sheet } from "@/components/ui/Sheet";
import { GRUPPI, type GruppoPortafoglio } from "@/lib/investimenti/gruppi";
import {
  crescita,
  dataAsse,
  dataBreve,
  dataIntera,
  etichettaAsse,
  nelPeriodo,
  nomePeriodo,
  senzaVuotoIniziale,
  somma,
  tacche,
  tracciato,
  variazione,
  type Periodo,
} from "@/lib/investimenti/andamento";
import { formatCurrency, formatPercent } from "@/lib/investimenti/format";
import type { GruppoStorico, PuntoPortafoglio } from "@/lib/investimenti/queries";
import type { IntervalloRapido } from "@/lib/investimenti/intervalli";
import s from "./andamento.module.css";

const TOTALE = "totale";
const PERIODI: { tipo: IntervalloRapido; breve: string }[] = [
  { tipo: "1s", breve: "1S" },
  { tipo: "1m", breve: "1M" },
  { tipo: "3m", breve: "3M" },
  { tipo: "6m", breve: "6M" },
  { tipo: "1a", breve: "1A" },
  { tipo: "tutto", breve: "Tutto" },
];
const ALTEZZA = 240;
const SOPRA = 10;
const SOTTO = 24;
const ASSE = 44;
const DESTRA = 8;

const conSegno = (n: number) => `${n >= 0 ? "+" : "−"}${formatCurrency(Math.abs(n))}`;
const verso = (n: number) => (n >= 0 ? s.su : s.giu);

// Stessi colori della ciambella; le cripto hanno tutte quel viola, in toni diversi.
function coloriSerie(gruppi: GruppoStorico[]): Map<string, string> {
  let cripto = 0;
  return new Map(
    gruppi.map((g) => {
      if (g.chiave in GRUPPI) return [g.chiave, GRUPPI[g.chiave as GruppoPortafoglio].colore];
      const base = GRUPPI.crypto.colore;
      const n = cripto++;
      return [g.chiave, n === 0 ? base : `color-mix(in srgb, ${base} ${Math.max(40, 100 - n * 25)}%, var(--foreground))`];
    })
  );
}

export function AndamentoPortafoglio({ punti: tutti, gruppi }: { punti: PuntoPortafoglio[]; gruppi: GruppoStorico[] }) {
  const punti = useMemo(() => senzaVuotoIniziale(tutti), [tutti]);
  const [periodo, setPeriodo] = useState<Periodo>({ tipo: "3m" });
  // Si parte dal solo totale, una linea che si capisce subito; il resto si accende.
  const [accese, setAccese] = useState<string[]>([TOTALE]);
  const [inPercento, setInPercento] = useState(false);
  const [tocco, setTocco] = useState<number | null>(null);
  const [scegliDate, setScegliDate] = useState(false);
  const [largo, setLargo] = useState(0);
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!area.current) return;
    const o = new ResizeObserver(([e]) => setLargo(Math.round(e.contentRect.width)));
    o.observe(area.current);
    return () => o.disconnect();
  }, []);

  const dati = useMemo(() => nelPeriodo(punti, periodo), [punti, periodo]);
  // Solo ciò che in questo periodo c'era davvero (niente posizioni chiuse da tempo).
  const presenti = useMemo(() => gruppi.filter((g) => dati.some((p) => typeof p[g.chiave] === "number")), [gruppi, dati]);
  const colori = useMemo(() => coloriSerie(gruppi), [gruppi]);
  const serie = [
    { chiave: TOTALE, label: "Totale", colore: "var(--foreground)" },
    ...presenti.map((g) => ({ ...g, colore: colori.get(g.chiave)! })),
  ];
  const attive = serie.filter((x) => accese.includes(x.chiave));
  const visibili = attive.length ? attive : serie.slice(0, 1);

  const primo = dati[0];
  const quale = tocco !== null && tocco < dati.length ? tocco : dati.length - 1;
  const punto = dati[quale];
  // Il numero grande: il totale se è acceso, altrimenti la somma dei gruppi accesi.
  const conTotale = visibili.some((x) => x.chiave === TOTALE);
  const chiavi = conTotale ? [TOTALE] : visibili.map((x) => x.chiave);
  const v = variazione(primo, punto, chiavi);

  const disegno = useMemo(() => {
    if (!largo || dati.length === 0) return null;
    const lista = visibili.map((x) =>
      inPercento ? crescita(dati, x.chiave) : dati.map((p) => (typeof p[x.chiave] === "number" ? (p[x.chiave] as number) : null))
    );
    const valori = lista.flat().filter((n): n is number => n !== null);
    if (!valori.length) return null;
    const scala = tacche(Math.min(...valori), Math.max(...valori));
    const [min, max] = [scala[0], scala[scala.length - 1]];
    const x = (i: number) => ASSE + (dati.length > 1 ? i / (dati.length - 1) : 1) * (largo - ASSE - DESTRA);
    const y = (n: number) => SOPRA + (1 - (n - min) / (max - min)) * (ALTEZZA - SOPRA - SOTTO);
    const quante = Math.min(dati.length, largo > 480 ? 5 : 4);
    const date = [...new Set(Array.from({ length: quante }, (_, i) => Math.round((i * (dati.length - 1)) / Math.max(1, quante - 1))))];
    return { scala, x, y, date, lista, linee: lista.map((l) => tracciato(l, x, y)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `visibili` cambia solo con queste
  }, [largo, dati, accese, inPercento]);

  // Minimo e massimo del periodo per ciò che si sta guardando.
  const estremi = useMemo(() => {
    const valori = dati.map((p) => ({ data: p.data, n: somma(p, chiavi) })).filter((e) => e.n > 0);
    if (valori.length < 2) return null;
    return {
      min: valori.reduce((a, b) => (b.n < a.n ? b : a)),
      max: valori.reduce((a, b) => (b.n > a.n ? b : a)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `chiavi` cambia solo con queste
  }, [dati, accese]);

  function accendi(chiave: string) {
    // Una resta sempre accesa: un grafico vuoto non dice nulla.
    setAccese((prima) => {
      const ora = visibili.map((x) => x.chiave);
      if (!ora.includes(chiave)) return [...prima, chiave];
      return ora.length > 1 ? ora.filter((k) => k !== chiave) : prima;
    });
  }

  function leggi(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const quota = (e.clientX - r.left - ASSE) / (r.width - ASSE - DESTRA);
    setTocco(Math.round(Math.max(0, Math.min(1, quota)) * (dati.length - 1)));
  }

  if (punti.length === 0) {
    return (
      <div className={`card ${s.card}`}>
        <p className="text-[15px]">Nessuno storico ancora disponibile.</p>
        <p className={s.nota}>Si riempie da solo dopo il primo acquisto con un prezzo collegato.</p>
      </div>
    );
  }

  return (
    <div className={`card ${s.card}`}>
      <div className="relative">
        <div role="group" aria-label="Unità del grafico" className={`${s.fila} ${s.unita}`}>
          <button type="button" aria-pressed={!inPercento} aria-label="Valore in euro" onClick={() => setInPercento(false)}>
            €
          </button>
          <button type="button" aria-pressed={inPercento} aria-label="Crescita in percentuale" onClick={() => setInPercento(true)}>
            %
          </button>
        </div>
        <p className={`${s.nota} ${s.accanto}`}>
          {conTotale ? "Totale" : visibili.map((x) => x.label).join(" + ")}
          {punto && ` · ${dataIntera(punto.data)}`}
        </p>
        <p className={`importo ${s.valore}`}>{formatCurrency(somma(punto, chiavi))}</p>
        <p className="mt-1.5 text-[15px] font-semibold">
          <span className={`importo ${verso(v.guadagno)}`}>{conSegno(v.guadagno)}</span>{" "}
          {v.percento !== null && <span className={verso(v.guadagno)}>({formatPercent(v.percento)})</span>}{" "}
          <span className="font-normal text-muted">di guadagno {tocco === null ? nomePeriodo(periodo) : primo && `dal ${dataBreve(primo.data)}`}</span>
        </p>
        {Math.abs(v.acquisti) >= 1 && (
          <p className={s.nota}>
            In più hai {v.acquisti > 0 ? "comprato" : "venduto"} per <span className="importo">{formatCurrency(Math.abs(v.acquisti))}</span>.
          </p>
        )}
      </div>

      <div className={s.periodi}>
        <div role="group" aria-label="Periodo" className={s.fila}>
          {PERIODI.map((p) => (
            <button
              key={p.tipo}
              type="button"
              aria-pressed={periodo.tipo === p.tipo}
              aria-label={nomePeriodo({ tipo: p.tipo })}
              onClick={() => {
                setTocco(null);
                setPeriodo({ tipo: p.tipo });
              }}
            >
              {p.breve}
            </button>
          ))}
        </div>
        <button type="button" className={s.calendario} aria-pressed={periodo.tipo === "date"} aria-label="Scegli le date" onClick={() => setScegliDate(true)}>
          <CalendarDays className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={area}
        className={`grafico-importi ${s.grafico}`}
        onPointerDown={leggi}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && leggi(e)}
        onPointerUp={(e) => e.pointerType !== "mouse" && setTocco(null)}
        onPointerCancel={() => setTocco(null)}
        onPointerLeave={() => setTocco(null)}
      >
        {disegno ? (
          <svg role="img" aria-label={`Andamento di ${visibili.map((x) => x.label).join(", ")} ${nomePeriodo(periodo)}`}>
            <defs>
              <linearGradient id="andamento-sotto" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={visibili[0].colore} stopOpacity="0.2" />
                <stop offset="1" stopColor={visibili[0].colore} stopOpacity="0" />
              </linearGradient>
            </defs>
            <g className={inPercento ? undefined : "asse-importi"}>
              {disegno.scala.map((n) => (
                <text key={n} x={ASSE - 8} y={disegno.y(n) + 4} textAnchor="end">
                  {etichettaAsse(n, disegno.scala[1] - disegno.scala[0])}
                  {inPercento && "%"}
                </text>
              ))}
            </g>
            {disegno.scala.map((n) => (
              <line key={n} x1={ASSE} x2={largo - DESTRA} y1={disegno.y(n)} y2={disegno.y(n)} stroke="var(--border)" strokeOpacity="0.7" />
            ))}
            {disegno.date.map((i, n) => (
              <text key={i} x={disegno.x(i)} y={ALTEZZA - 4} textAnchor={n === 0 ? "start" : n === disegno.date.length - 1 ? "end" : "middle"}>
                {dataAsse(dati[i].data, dati.length)}
              </text>
            ))}
            {/* Una linea sola: si riempie sotto. Con più linee il riempimento confonde. */}
            {visibili.length === 1 && dati.length > 1 && disegno.lista[0][0] !== null && !disegno.linee[0].slice(1).includes("M") && (
              <path d={`${disegno.linee[0]}L${disegno.x(dati.length - 1)} ${ALTEZZA - SOTTO}L${disegno.x(0)} ${ALTEZZA - SOTTO}Z`} fill="url(#andamento-sotto)" />
            )}
            {visibili.map((x, i) => (
              <path key={x.chiave} d={disegno.linee[i]} fill="none" stroke={x.colore} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {tocco !== null && <line x1={disegno.x(quale)} x2={disegno.x(quale)} y1={SOPRA} y2={ALTEZZA - SOTTO} stroke="var(--muted)" strokeDasharray="3 3" />}
            {visibili.map((x, i) => {
              const n = disegno.lista[i][quale];
              return typeof n === "number" ? (
                <circle key={x.chiave} cx={disegno.x(quale)} cy={disegno.y(n)} r="5" fill={x.colore} stroke="var(--surface)" strokeWidth="2" />
              ) : null;
            })}
          </svg>
        ) : (
          largo > 0 && <p className={`${s.nota} pt-20 text-center`}>In queste date non c&apos;è nulla da mostrare.</p>
        )}
      </div>

      {estremi && (
        <div className={s.estremi}>
          <span>
            Minimo, {dataBreve(estremi.min.data)}
            <b className="importo">{formatCurrency(estremi.min.n)}</b>
          </span>
          <span>
            Massimo, {dataBreve(estremi.max.data)}
            <b className="importo">{formatCurrency(estremi.max.n)}</b>
          </span>
        </div>
      )}

      <div role="group" aria-label="Cosa mostrare nel grafico" className={s.serie}>
        {serie.map((x) => {
          const suo = variazione(primo, punto, [x.chiave]);
          return (
            <button
              key={x.chiave}
              type="button"
              data-tutto={x.chiave === TOTALE || (presenti.length % 2 === 1 && x === serie[serie.length - 1])}
              aria-pressed={visibili.includes(x)}
              onClick={() => accendi(x.chiave)}
              style={{ "--k": x.colore } as CSSProperties}
            >
              <span className={s.nome}>
                <i aria-hidden="true" />
                <span className="truncate">{x.label}</span>
                {suo.percento !== null && <span className={`${s.perc} ${verso(suo.guadagno)}`}>{formatPercent(suo.percento)}</span>}
              </span>
              <span className={`importo ${s.cifra}`}>{formatCurrency(somma(punto, [x.chiave]))}</span>
            </button>
          );
        })}
      </div>

      {scegliDate && (
        <ScegliDate
          prima={punti[0].data}
          ultima={punti[punti.length - 1].data}
          dal={periodo.tipo === "date" ? periodo.dal : (primo?.data ?? punti[0].data)}
          al={periodo.tipo === "date" ? periodo.al : punti[punti.length - 1].data}
          onChiudi={() => setScegliDate(false)}
          onScegli={(dal, al) => {
            setTocco(null);
            setPeriodo({ tipo: "date", dal, al });
            setScegliDate(false);
          }}
        />
      )}
    </div>
  );
}

function ScegliDate({
  prima,
  ultima,
  dal,
  al,
  onChiudi,
  onScegli,
}: {
  prima: string;
  ultima: string;
  dal: string;
  al: string;
  onChiudi: () => void;
  onScegli: (dal: string, al: string) => void;
}) {
  const [da, setDa] = useState(dal);
  const [a, setA] = useState(al);
  return createPortal(
    <Sheet onClose={onChiudi} className="max-w-md p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="investimenti.periodo">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          // Invertite: si rimettono in ordine invece di dare errore.
          onScegli(da < a ? da : a, da < a ? a : da);
        }}
      >
        <TestataFoglio titolo="Scegli le date" onIndietro={onChiudi} />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Dal</span>
          <input type="date" required min={prima} max={ultima} value={da} onChange={(e) => setDa(e.target.value)} className="field-input" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Al</span>
          <input type="date" required min={prima} max={ultima} value={a} onChange={(e) => setA(e.target.value)} className="field-input" />
        </label>
        <PiedeFoglio>
          <button type="submit" className="btn-primary">
            Conferma
          </button>
        </PiedeFoglio>
      </form>
    </Sheet>,
    document.querySelector(".app-shell") ?? document.body
  );
}
