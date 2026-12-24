"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {
  Apple,
  CalendarDays,
  Dumbbell,
  Footprints,
  Moon,
  Plus,
  Sun,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  adesso as calcolaAdesso,
  corsie,
  durata,
  hm,
  momentoDelGiorno,
  saluto,
  type Blocco,
  type ImpegnoProssimo,
} from "@/lib/oggi/giornata";
import type { Curiosita } from "@/lib/oggi/curiosita";
import { oreSonno } from "@/lib/garmin/dati";
import { altezzaSole } from "@/lib/shell/tema";
import { Cielo } from "./Cielo";
import s from "./giornata.module.css";

export type DatiHome = {
  oggi: string;
  dataLunga: string;
  oraIniziale: number;
  // Lo stesso momento in millisecondi: serve per l'altezza del sole.
  istante: number;
  nome: string;
  blocchi: Blocco[] | null;
  curiosita: Curiosita[];
  // Titoli degli eventi di tutto il giorno (e compleanni) di oggi.
  interi: string[];
  // Cosa arriva da domani in poi, al massimo quattro voci.
  prossimi: ImpegnoProssimo[];
  spese: {
    oggi: number;
    ieri: number;
    mese: number;
    mesePrima: number | null;
    nomeMese: string;
    nomeMesePrima: string;
  } | null;
  movimenti: { id: string; titolo: string; data: string; categoria: string; colore: string; importo: number; tipo: "spesa" | "entrata" }[] | null;
  // storico = valore degli ultimi 3 mesi, solo per la linea nel riquadro.
  portafoglio: { valore: number; plusPct: number | null; storico: number[] } | null;
  // null = lettura fallita; collegato = c'è un orologio Garmin.
  salute: { sonnoMin: number | null; passi: number | null; obiettivoPassi: number; collegato: boolean } | null;
  kcal: { mangiate: number; target: number | null } | null;
  allenamento: { titolo: string | null; orario: string | null; fatto: boolean } | null;
};

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const euro0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`;

// Ora decimale corrente in Italia, ricalcolata ogni minuto dall'orologio del
// telefono: nessuna richiesta al server.
function useOraItalia(iniziale: number, istanteIniziale: number): { ora: number; istante: number } {
  const [adesso, setAdesso] = useState({ ora: iniziale, istante: istanteIniziale });
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const aggiorna = () => {
      const d = new Date();
      const [h, m] = fmt.format(d).split(":").map(Number);
      setAdesso({ ora: h + m / 60, istante: d.getTime() });
    };
    aggiorna();
    const id = window.setInterval(aggiorna, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return adesso;
}

function Importo({ children }: { children: ReactNode }) {
  return <span className="importo">{children}</span>;
}

export function HomeGiornata({ dati }: { dati: DatiHome }) {
  const { ora, istante } = useOraItalia(dati.oraIniziale, dati.istante);
  // Il cielo segue solo il sole vero: niente scelta manuale.
  const momento = momentoDelGiorno(altezzaSole(istante), ora);
  const blocchi = dati.blocchi ?? [];
  const ora_ = calcolaAdesso(blocchi, ora);

  return (
    <div className={s.home}>
      <section data-anima data-fb-area="oggi.giornata.hero" className={`${s.hero} ${s.entra}`} data-momento={momento}>
        <Cielo momento={momento} />
        <span className={s.astro} data-momento={momento} aria-hidden="true" />
        <span className={s.nuvola} data-momento={momento} aria-hidden="true" />
        <span className={s.nuvola} data-momento={momento} aria-hidden="true" />
        <div className={s.heroIn}>
          <div>
            <span className={s.chip}>
              {momento === "notte" ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />} {hm(ora)} · <span className="first-letter:uppercase">{dati.dataLunga}</span>
            </span>
            <h1 className={s.saluto}>
              {saluto(ora)},<em>{dati.nome}</em>
            </h1>
            <Riassunto dati={dati} adesso={ora_} />
            <RigaCuriosa righe={dati.curiosita} inizio={Math.floor(dati.oraIniziale)} />
          </div>
          <Anello blocchi={blocchi} ora={ora} adesso={ora_} disponibile={dati.blocchi !== null} />
        </div>
      </section>

      <section data-anima data-fb-area="oggi.giornata.tessere" className={`${s.tessere} ${s.entra}`} style={{ animationDelay: "80ms" }}>
        <Tessere dati={dati} />
      </section>

      <div className={s.griglia}>
        <section data-fb-area="oggi.giornata.spese" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-amber)", animationDelay: "140ms" } as CSSProperties}>
          <UltimeSpese dati={dati} />
        </section>
        <section data-fb-area="oggi.giornata.agenda" className={s.entra} style={{ "--c": "var(--lp-blue)", animationDelay: "180ms" } as CSSProperties}>
          <LaGiornata blocchi={dati.blocchi} interi={dati.interi} prossimi={dati.prossimi} ora={ora} />
        </section>
      </div>
    </div>
  );
}

function Riassunto({ dati, adesso }: { dati: DatiHome; adesso: ReturnType<typeof calcolaAdesso> }) {
  const { spese } = dati;
  return (
    <>
      <p className={s.riassunto}>
        {spese ? (
          spese.oggi > 0 ? (
            <>
              Oggi hai speso <b><Importo>{euro.format(spese.oggi)}</Importo></b>
              {spese.ieri > 0 && (
                <>
                  {" "}
                  (ieri <Importo>{euro.format(spese.ieri)}</Importo>)
                </>
              )}
              .
            </>
          ) : (
            <>Oggi nessuna spesa registrata.</>
          )
        ) : (
          <>Spese non disponibili.</>
        )}
      </p>
      {adesso.tipo !== "libero" && (
        <p className={s.riassuntoNota}>
          {adesso.tipo === "in-corso" ? "Adesso: " : "Dopo: "}
          <b>{adesso.blocco.titolo}</b>
          {adesso.tipo === "in-corso" ? `, finisce alle ${hm(adesso.blocco.fine)}` : ` alle ${hm(adesso.blocco.inizio)}`}.
        </p>
      )}
    </>
  );
}

// Una curiosità diversa ogni ora; toccandola si passa alla prossima.
function RigaCuriosa({ righe, inizio }: { righe: Curiosita[]; inizio: number }) {
  const [salto, setSalto] = useState(0);
  const c = righe[(inizio + salto) % righe.length];
  if (!c) return null;
  return (
    <button type="button" className={s.curiosita} onClick={() => setSalto((n) => n + 1)} aria-live="polite">
      <span key={salto}>
        {c.prima}
        <b>{c.importo ? <Importo>{c.valore}</Importo> : c.valore}</b>
        {c.dopo}
      </span>
    </button>
  );
}

// Orologio di 24 ore: mezzanotte in alto e senso orario (6 a destra, 12 in
// basso, 18 a sinistra), archi colorati per ogni blocco.
const angolo = (h: number) => (h / 24) * 360;
// Arrotondati: le ultime cifre di seno e coseno cambiano tra server e telefono, e React segnalava la differenza.
const cent = (n: number) => Math.round(n * 100) / 100;
const punto = (r: number, a: number): [number, number] => [cent(150 + r * Math.sin((a * Math.PI) / 180)), cent(150 - r * Math.cos((a * Math.PI) / 180))];
function arco(r: number, h1: number, h2: number) {
  const a1 = angolo(h1);
  const a2 = angolo(h2);
  const [x1, y1] = punto(r, a1);
  const [x2, y2] = punto(r, a2);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function Anello({
  blocchi,
  ora,
  adesso,
  disponibile,
}: {
  blocchi: Blocco[];
  ora: number;
  adesso: ReturnType<typeof calcolaAdesso>;
  disponibile: boolean;
}) {
  const tacche = useMemo(
    () =>
      Array.from({ length: 24 }, (_, h) => {
        const [a, b] = punto(132, angolo(h));
        const [c, d] = punto(h % 6 ? 137 : 142, angolo(h));
        return <line key={h} x1={a} y1={b} x2={c} y2={d} stroke="var(--hero-tratto)" strokeWidth={h % 6 ? 1 : 2} />;
      }),
    []
  );
  const [nx, ny] = punto(112, angolo(ora));
  // Mezzanotte esatta: l'arco da 0 a 24 non si disegna, si ferma a un passo prima.
  const fineArco = (h: number) => Math.min(h, 23.99);
  return (
    <div className={s.anello}>
      <svg viewBox="0 0 300 300" role="img" aria-label="Orologio della giornata con gli impegni di oggi">
        <circle cx="150" cy="150" r="128" fill="var(--hero-disco)" stroke="var(--hero-tratto)" />
        {tacche}
        {[
          [0, "0"],
          [6, "6"],
          [12, "12"],
          [18, "18"],
        ].map(([h, t]) => {
          const [x, y] = punto(156, angolo(Number(h)));
          return (
            <text key={t} x={x} y={y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--hero-ink)">
              {t}
            </text>
          );
        })}
        {ora > 0.2 && <path d={arco(112, 0, fineArco(ora))} stroke="var(--hero-passato)" strokeWidth="16" fill="none" />}
        {blocchi.map((b) => (
          <path
            key={b.id}
            d={arco(112, b.inizio + 0.08, fineArco(Math.max(b.fine - 0.08, b.inizio + 0.2)))}
            stroke={b.colore}
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
            opacity={b.fine <= ora ? 0.45 : 1}
          />
        ))}
        <circle cx={nx} cy={ny} r="9" fill="#fff" stroke="var(--hero-adesso)" strokeWidth="4" />
      </svg>
      <div className={s.anelloCentro}>
        {!disponibile ? (
          <>
            <div className={s.anelloTitolo}>Agenda</div>
            <div className={s.anelloNota}>non disponibile</div>
          </>
        ) : adesso.tipo === "in-corso" ? (
          <>
            <span className={s.anelloStato}>ORA</span>
            <div className={s.anelloTitolo}>{adesso.blocco.titolo}</div>
            <div className={s.anelloNumero}>{durata(adesso.rimasto)}</div>
            <div className={s.anelloNota}>rimasti · fino alle {hm(adesso.blocco.fine)}</div>
          </>
        ) : adesso.tipo === "prossimo" ? (
          <>
            <span className={s.anelloStato} style={{ color: "var(--hero-stato)" }}>
              TRA
            </span>
            <div className={s.anelloNumero}>{durata(adesso.manca)}</div>
            <div className={s.anelloTitolo}>{adesso.blocco.titolo}</div>
            <div className={s.anelloNota}>alle {hm(adesso.blocco.inizio)}</div>
          </>
        ) : (
          <>
            <div className={s.anelloNumero}>Libero</div>
            <div className={s.anelloNota}>{blocchi.length ? "impegni finiti per oggi" : "niente in agenda oggi"}</div>
          </>
        )}
      </div>
    </div>
  );
}

function Tessera({
  href,
  colore,
  icona,
  etichetta,
  valore,
  sotto,
  quota,
  linea,
  larga,
}: {
  href: string;
  colore: string;
  icona: ReactNode;
  etichetta: string;
  valore: ReactNode;
  sotto: ReactNode;
  quota?: number;
  linea?: number[];
  larga?: boolean;
}) {
  return (
    <Link prefetch={false} href={href} className={s.tessera} data-larga={larga} style={{ "--c": colore } as CSSProperties}>
      <span className={s.tesseraTesta}>
        <span className={s.icona}>{icona}</span>
        {etichetta}
      </span>
      <span className={s.valore}>{valore}</span>
      <span className={s.sotto}>{sotto}</span>
      {quota !== undefined && (
        <span className={s.barra} aria-hidden="true">
          <i style={{ width: `${Math.max(3, Math.min(100, quota * 100))}%` }} />
        </span>
      )}
      {linea && linea.length > 1 && <Lineetta valori={linea} />}
    </Link>
  );
}

// Andamento in miniatura: solo la forma, nessun numero né tocco.
function Lineetta({ valori }: { valori: number[] }) {
  const min = Math.min(...valori);
  const salto = Math.max(...valori) - min || 1;
  const punti = valori.map((v, i) => `${((i / (valori.length - 1)) * 100).toFixed(1)},${(18 - ((v - min) / salto) * 16).toFixed(1)}`).join(" ");
  return (
    <svg className={s.lineetta} viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={punti} fill="none" stroke="var(--c)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tessere({ dati }: { dati: DatiHome }) {
  const { spese, portafoglio, salute, kcal, allenamento } = dati;
  const attesaOrologio = !salute ? "non disponibile" : salute.collegato ? "in arrivo dall'orologio" : "orologio da collegare";
  const confronto = spese && spese.mesePrima !== null && spese.mesePrima > 0 ? spese.mese / spese.mesePrima : null;
  return (
    <>
      <Tessera
        href="/spese"
        colore="var(--lp-amber)"
        icona={<Wallet size={18} aria-hidden="true" />}
        etichetta="Spese di oggi"
        valore={spese ? <Importo>{euro.format(spese.oggi)}</Importo> : "—"}
        sotto={spese ? <>ieri <Importo>{euro.format(spese.ieri)}</Importo></> : "spese non disponibili"}
      />
      <Tessera
        href="/spese"
        colore="var(--lp-red)"
        icona={<CalendarDays size={18} aria-hidden="true" />}
        etichetta={spese ? spese.nomeMese.charAt(0).toUpperCase() + spese.nomeMese.slice(1) : "Mese"}
        valore={spese ? <Importo>{euro0.format(spese.mese)}</Importo> : "—"}
        sotto={
          spese && confronto !== null ? (
            <>
              {pct((confronto - 1) * 100)} su {spese.nomeMesePrima} a oggi
            </>
          ) : spese ? (
            "uscite del mese"
          ) : (
            "non disponibile"
          )
        }
        quota={confronto !== null ? Math.min(1, confronto) : undefined}
      />
      <Tessera
        href="/investimenti"
        colore="var(--lp-violet)"
        icona={<TrendingUp size={18} aria-hidden="true" />}
        etichetta="Portafoglio"
        valore={portafoglio ? <Importo>{euro0.format(portafoglio.valore)}</Importo> : "—"}
        sotto={
          portafoglio?.plusPct != null ? (
            <span className={portafoglio.plusPct >= 0 ? s.su : s.giu}>{pct(portafoglio.plusPct)} sul caricato</span>
          ) : (
            "non disponibile"
          )
        }
        linea={portafoglio?.storico}
      />
      <Tessera
        href="/alimentazione"
        colore="var(--lp-sky)"
        icona={<Apple size={18} aria-hidden="true" />}
        etichetta="Kcal"
        valore={kcal ? kcal.mangiate.toLocaleString("it-IT") : "—"}
        sotto={kcal ? (kcal.target ? `di ${kcal.target.toLocaleString("it-IT")} oggi` : "obiettivo da impostare") : "non disponibile"}
        quota={kcal?.target ? kcal.mangiate / kcal.target : undefined}
      />
      <Tessera
        href="/oggi/salute#passi"
        colore="var(--lp-green)"
        icona={<Footprints size={18} aria-hidden="true" />}
        etichetta="Passi"
        valore={salute?.passi != null ? salute.passi.toLocaleString("it-IT") : "—"}
        sotto={salute?.passi != null ? `di ${salute.obiettivoPassi.toLocaleString("it-IT")}` : attesaOrologio}
        quota={salute?.passi != null ? salute.passi / salute.obiettivoPassi : undefined}
      />
      <Tessera
        href="/oggi/salute#sonno"
        colore="var(--lp-blue)"
        icona={<Moon size={18} aria-hidden="true" />}
        etichetta="Sonno"
        valore={salute?.sonnoMin != null ? oreSonno(salute.sonnoMin) : "—"}
        sotto={salute?.sonnoMin != null ? "stanotte" : attesaOrologio}
        quota={salute?.sonnoMin != null ? salute.sonnoMin / 480 : undefined}
      />
      <Tessera
        larga
        href="/allenamenti"
        colore="var(--lp-orange)"
        icona={<Dumbbell size={18} aria-hidden="true" />}
        etichetta="Allenamento"
        valore={allenamento ? (allenamento.fatto ? "Fatto" : allenamento.titolo ? "Da fare" : "Riposo") : "—"}
        sotto={
          allenamento
            ? allenamento.titolo
              ? [allenamento.titolo, allenamento.orario?.slice(0, 5)].filter(Boolean).join(" · ")
              : allenamento.fatto
                ? "sessione registrata"
                : "nessun impegno oggi"
            : "non disponibile"
        }
        quota={allenamento?.titolo ? (allenamento.fatto ? 1 : 0) : undefined}
      />
    </>
  );
}

const giornoCorto = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

function UltimeSpese({ dati }: { dati: DatiHome }) {
  const { movimenti, spese } = dati;
  return (
    <>
      {/* Tutta la card apre Spese; il pulsante in fondo resta un tocco a parte. */}
      <Link prefetch={false} href="/spese" className={s.tutta} aria-label="Apri le Spese" />
      <div className={s.cardTesta}>
        <span className={s.icona}>
          <Wallet size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 className={s.cardTitolo}>Ultimi movimenti</h2>
          {spese && (
            <p className={s.cardSotto}>
              Oggi <Importo>{euro.format(spese.oggi)}</Importo> · ieri <Importo>{euro.format(spese.ieri)}</Importo>
            </p>
          )}
        </div>
      </div>
      {movimenti === null ? (
        <p className={s.vuoto}>Movimenti non disponibili, riprova tra poco.</p>
      ) : movimenti.length === 0 ? (
        <p className={s.vuoto}>Nessun movimento ancora.</p>
      ) : (
        <ul className={s.movimenti}>
          {movimenti.map((m) => (
            <li key={m.id} data-fb-entita={`movimento:${m.id}`}>
              <div className={s.movimento}>
                <span className={s.pallino} style={{ background: m.colore }} aria-hidden="true" />
                <span className="min-w-0">
                  <span className={`${s.movimentoTitolo} block`}>{m.titolo}</span>
                  <span className={s.sotto}>
                    {giornoCorto.format(new Date(`${m.data}T00:00:00Z`))} · {m.categoria}
                  </span>
                </span>
                <span className={s.movimentoImporto} style={m.tipo === "entrata" ? { color: "var(--lp-green)" } : undefined}>
                  <Importo>
                    {m.tipo === "entrata" ? "+" : "−"}
                    {euro.format(Math.abs(m.importo))}
                  </Importo>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link prefetch={false} href="/spese/nuovo" className={`${s.pulsante} ${s.sopra}`}>
        <Plus size={18} aria-hidden="true" /> Aggiungi una spesa
      </Link>
    </>
  );
}

const INIZIO_LINEA = 6;
const FINE_LINEA = 24;

// La giornata in tre parti: cosa c'è adesso (o tra poco), la linea delle ore da
// scorrere col dito e cosa arriva dopo. Toccando in qualsiasi punto si apre l'Agenda.
function LaGiornata({ blocchi, interi, prossimi, ora }: { blocchi: Blocco[] | null; interi: string[]; prossimi: ImpegnoProssimo[]; ora: number }) {
  const scorri = useRef<HTMLDivElement>(null);
  const larghezzaOra = 64;
  // All'apertura la linea parte un'ora prima di adesso.
  useEffect(() => {
    const el = scorri.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, (Math.min(FINE_LINEA, ora) - INIZIO_LINEA - 1) * larghezzaOra);
    // Solo all'apertura: dopo, lo scorrimento è di Lorenzo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tutti = blocchi ?? [];
  const adesso = calcolaAdesso(tutti, ora);
  const primo = adesso.tipo === "libero" ? null : adesso.blocco;
  const visibili = tutti.filter((b) => b.fine > INIZIO_LINEA);
  const { corsia, totale } = corsie(visibili);
  const dopo = [
    ...tutti.filter((b) => b.inizio > ora && b.id !== primo?.id).map((b) => ({ id: b.id, giorno: "Oggi", ora: hm(b.inizio), titolo: b.titolo, colore: b.colore })),
    ...prossimi,
  ].slice(0, 4);

  return (
    <Link prefetch={false} href="/agenda" className={`${s.card} ${s.giornata}`}>
      <span className={s.cardTesta}>
        <span className={s.icona}>
          <CalendarDays size={22} aria-hidden="true" />
        </span>
        <span>
          <h2 className={s.cardTitolo}>La tua giornata</h2>
          <span className={`${s.cardSotto} block`}>
            {blocchi === null
              ? "Agenda non disponibile, riprova tra poco."
              : tutti.length
                ? `${tutti.length} ${tutti.length === 1 ? "impegno" : "impegni"} oggi`
                : "Oggi niente con un orario."}
          </span>
        </span>
      </span>

      {interi.length > 0 && (
        <span className={s.interi}>
          <b>Tutto il giorno:</b> {interi.join(", ")}
        </span>
      )}

      {primo && (
        <span className={s.primo} style={{ "--c": primo.colore } as CSSProperties}>
          <span className={s.primoStato}>{adesso.tipo === "in-corso" ? "Adesso" : adesso.tipo === "prossimo" ? `Tra ${durata(adesso.manca)}` : ""}</span>
          <span className={s.primoTitolo}>{primo.titolo}</span>
          <span className={s.primoOra}>
            {hm(primo.inizio)}–{hm(primo.fine)}
            {adesso.tipo === "in-corso" && ` · ancora ${durata(adesso.rimasto)}`}
          </span>
          {adesso.tipo === "in-corso" && (
            <span className={s.primoBarra} aria-hidden="true">
              <i style={{ width: `${Math.min(100, ((ora - primo.inizio) / (primo.fine - primo.inizio)) * 100)}%` }} />
            </span>
          )}
        </span>
      )}

      {visibili.length > 0 && (
        <span className={s.scorri} ref={scorri}>
          <span className={s.linea} style={{ width: (FINE_LINEA - INIZIO_LINEA) * larghezzaOra, "--corsie": totale } as CSSProperties}>
            {Array.from({ length: FINE_LINEA - INIZIO_LINEA }, (_, i) => (
              <span key={i} className={s.ora} style={{ left: i * larghezzaOra }}>
                {INIZIO_LINEA + i}
              </span>
            ))}
            {visibili.map((b) => {
              const da = Math.max(INIZIO_LINEA, b.inizio);
              return (
                <span
                  key={b.id}
                  className={s.blocco}
                  data-passato={b.fine <= ora}
                  style={{ "--c": b.colore, "--corsia": corsia.get(b.id), left: (da - INIZIO_LINEA) * larghezzaOra + 2, width: Math.max(40, (b.fine - da) * larghezzaOra - 4) } as CSSProperties}
                >
                  <span>{b.titolo}</span>
                </span>
              );
            })}
            {ora >= INIZIO_LINEA && <span className={s.adesso} style={{ left: (ora - INIZIO_LINEA) * larghezzaOra }} aria-hidden="true" />}
          </span>
        </span>
      )}

      {dopo.length > 0 && (
        <span className={s.dopo}>
          {dopo.map((x) => (
            <span key={x.id} className={s.dopoRiga} style={{ "--c": x.colore } as CSSProperties}>
              <span className={s.dopoQuando}>
                <b>{x.giorno}</b>
                {x.ora ?? "tutto il giorno"}
              </span>
              <span className={s.dopoTitolo}>{x.titolo}</span>
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}
