"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {
  Apple,
  CalendarDays,
  ChartPie,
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
  durata,
  hm,
  momentoDelGiorno,
  orePiene,
  saluto,
  statsGiornata,
  type Blocco,
  type GruppoAllocazione,
} from "@/lib/oggi/giornata";
import { oreSonno } from "@/lib/garmin/dati";
import type { RitmoBudget } from "@/lib/spese/budget";
import { UMORI } from "@/lib/oggi/vita";
import { Cielo } from "./Cielo";
import { GraficoPortafoglio } from "./GraficoPortafoglio";
import s from "./giornata.module.css";

export type DatiHome = {
  oggi: string;
  dataLunga: string;
  oraIniziale: number;
  nome: string;
  blocchi: Blocco[] | null;
  // Titoli degli eventi di tutto il giorno (e compleanni) di oggi.
  interi: string[];
  spese: {
    oggi: number;
    ieri: number;
    mese: number;
    mesePrima: number | null;
    nomeMese: string;
    nomeMesePrima: string;
    budget: RitmoBudget | null;
  } | null;
  movimenti: { id: string; titolo: string; data: string; categoria: string; colore: string; importo: number; tipo: "spesa" | "entrata" }[] | null;
  portafoglio: {
    valore: number;
    plus: number;
    plusPct: number | null;
    principale: { ticker: string; nome: string; quota: number } | null;
    allocazione: GruppoAllocazione[];
    storico: { data: string; totale: number }[];
  } | null;
  // null = lettura fallita; collegato = c'è un orologio Garmin.
  salute: { sonnoMin: number | null; passi: number | null; obiettivoPassi: number; collegato: boolean } | null;
  kcal: { mangiate: number; target: number | null } | null;
  allenamento: { titolo: string | null; orario: string | null; fatto: boolean } | null;
  // undefined = diario non disponibile (migration 042 mancante o errore)
  umoreOggi?: number | null;
};

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const euro0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`;

const COLORI_ALLOCAZIONE = ["var(--lp-blue)", "var(--lp-green)", "#d946ef", "var(--lp-amber)", "var(--lp-orange)"];


// Ora decimale corrente in Italia, ricalcolata ogni minuto dall'orologio del
// telefono: nessuna richiesta al server.
function useOraItalia(iniziale: number): number {
  const [ora, setOra] = useState(iniziale);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const aggiorna = () => {
      const [h, m] = fmt.format(new Date()).split(":").map(Number);
      setOra(h + m / 60);
    };
    aggiorna();
    const id = window.setInterval(aggiorna, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return ora;
}

function Importo({ children }: { children: ReactNode }) {
  return <span className="importo">{children}</span>;
}

export function HomeGiornata({ dati }: { dati: DatiHome }) {
  const ora = useOraItalia(dati.oraIniziale);
  // Il cielo segue solo l'ora vera (Europe/Rome): niente scelta manuale.
  const momento = momentoDelGiorno(ora);
  const blocchi = dati.blocchi ?? [];
  const ora_ = calcolaAdesso(blocchi, ora);

  return (
    <div className={s.home}>
      <section data-fb-area="oggi.giornata.hero" className={`${s.hero} ${s.entra}`} data-momento={momento}>
        <Cielo momento={momento} />
        <span className={s.astro} data-momento={momento} aria-hidden="true" />
        <div className={s.heroIn}>
          <div>
            <span className={s.chip}>
              {momento === "notte" ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />} {hm(ora)} · <span className="first-letter:uppercase">{dati.dataLunga}</span>
            </span>
            <h1 className={s.saluto}>
              {saluto(momento)},<em>{dati.nome}</em>
            </h1>
            <Riassunto dati={dati} adesso={ora_} />
          </div>
          <Anello blocchi={blocchi} ora={ora} adesso={ora_} disponibile={dati.blocchi !== null} />
        </div>
      </section>

      <section data-fb-area="oggi.giornata.tessere" className={`${s.tessere} ${s.entra}`} style={{ animationDelay: "80ms" }}>
        <Tessere dati={dati} />
      </section>

      <div className={s.griglia}>
        <section data-fb-area="oggi.giornata.spese" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-amber)", animationDelay: "140ms" } as CSSProperties}>
          <UltimeSpese dati={dati} />
        </section>
        <section data-fb-area="oggi.giornata.portafoglio" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-violet)", animationDelay: "180ms" } as CSSProperties}>
          <CartaPortafoglio portafoglio={dati.portafoglio} />
        </section>
      </div>

      <section data-fb-area="oggi.giornata.agenda" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-blue)", animationDelay: "220ms" } as CSSProperties}>
        <LaGiornata blocchi={dati.blocchi} interi={dati.interi} ora={ora} />
      </section>

      {dati.umoreOggi !== undefined && (
        <section data-fb-area="oggi.giornata.chiudi" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-green)", animationDelay: "260ms" } as CSSProperties}>
          <ChiudiGiornata umore={dati.umoreOggi} oggi={dati.oggi} />
        </section>
      )}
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
      {spese?.budget && (
        <p className={s.riassuntoNota}>
          {spese.budget.residuo > 0 ? (
            <>
              Ti restano <b><Importo>{euro.format(spese.budget.perGiorno)}</Importo></b> al giorno fino a fine mese.
            </>
          ) : (
            <>
              Budget del mese superato di <b><Importo>{euro.format(-spese.budget.residuo)}</Importo></b>.
            </>
          )}
        </p>
      )}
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
  larga,
}: {
  href: string;
  colore: string;
  icona: ReactNode;
  etichetta: string;
  valore: ReactNode;
  sotto: ReactNode;
  quota?: number;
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
    </Link>
  );
}

function Tessere({ dati }: { dati: DatiHome }) {
  const { spese, portafoglio, salute, kcal, allenamento } = dati;
  const attesaOrologio = !salute ? "non disponibile" : salute.collegato ? "in arrivo dall'orologio" : "collega il Garmin";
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
          spese?.budget ? (
            <>
              di <Importo>{euro0.format(spese.budget.budget)}</Importo> ·{" "}
              {spese.budget.residuo > 0 ? (
                <>
                  <Importo>{euro.format(spese.budget.perGiorno)}</Importo>/giorno
                </>
              ) : (
                "superato"
              )}
            </>
          ) : spese && confronto !== null ? (
            <>
              {pct((confronto - 1) * 100)} su {spese.nomeMesePrima} a oggi
            </>
          ) : spese ? (
            "uscite del mese"
          ) : (
            "non disponibile"
          )
        }
        quota={spese?.budget ? Math.min(1, spese.budget.quota) : confronto !== null ? Math.min(1, confronto) : undefined}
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
      />
      <Tessera
        href="/oggi/salute"
        colore="var(--lp-blue)"
        icona={<Moon size={18} aria-hidden="true" />}
        etichetta="Sonno"
        valore={salute?.sonnoMin != null ? oreSonno(salute.sonnoMin) : "—"}
        sotto={salute?.sonnoMin != null ? "stanotte" : attesaOrologio}
        quota={salute?.sonnoMin != null ? salute.sonnoMin / 480 : undefined}
      />
      <Tessera
        href="/oggi/salute"
        colore="var(--lp-green)"
        icona={<Footprints size={18} aria-hidden="true" />}
        etichetta="Passi"
        valore={salute?.passi != null ? salute.passi.toLocaleString("it-IT") : "—"}
        sotto={salute?.passi != null ? `di ${salute.obiettivoPassi.toLocaleString("it-IT")}` : attesaOrologio}
        quota={salute?.passi != null ? salute.passi / salute.obiettivoPassi : undefined}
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
              <Link prefetch={false} href="/spese/gestione" className={s.movimento}>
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
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link prefetch={false} href="/spese/nuovo" className={s.pulsante}>
        <Plus size={18} aria-hidden="true" /> Aggiungi una spesa
      </Link>
    </>
  );
}

function CartaPortafoglio({ portafoglio }: { portafoglio: DatiHome["portafoglio"] }) {
  return (
    <>
      <div className={s.cardTesta}>
        <span className={s.icona}>
          <ChartPie size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 className={s.cardTitolo}>Portafoglio</h2>
          <p className={s.cardSotto}>Ultimi 3 mesi · scorri col dito</p>
        </div>
        <Link prefetch={false} href="/investimenti" className={`${s.cardAzione} ${s.su}`} style={{ color: "var(--lp-violet)" }}>
          Apri
        </Link>
      </div>
      {portafoglio === null ? (
        <p className={s.vuoto}>Portafoglio non disponibile, riprova tra poco.</p>
      ) : (
        <>
          <GraficoPortafoglio storico={portafoglio.storico} valoreAttuale={portafoglio.valore} />
          {portafoglio.allocazione.length > 0 && (
            <div className={s.legenda}>
              {portafoglio.allocazione.map((g, i) => (
                <span key={g.chiave}>
                  <i style={{ background: COLORI_ALLOCAZIONE[i % COLORI_ALLOCAZIONE.length] }} />
                  {g.etichetta} {Math.round(g.quota * 100)}%
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

const INIZIO_LINEA = 6;
const FINE_LINEA = 24;

function LaGiornata({ blocchi, interi, ora }: { blocchi: Blocco[] | null; interi: string[]; ora: number }) {
  const scorri = useRef<HTMLDivElement>(null);
  const larghezzaOra = 72;
  // All'apertura la linea parte un'ora prima di adesso.
  useEffect(() => {
    const el = scorri.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, (Math.min(FINE_LINEA, ora) - INIZIO_LINEA - 1) * larghezzaOra);
    // Solo all'apertura: dopo, lo scorrimento è di Lorenzo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (blocchi === null) {
    return (
      <>
        <TestaGiornata sotto="Agenda non disponibile, riprova tra poco." />
      </>
    );
  }
  const st = statsGiornata(blocchi, ora);
  const piene = orePiene(blocchi, INIZIO_LINEA, FINE_LINEA);
  const visibili = blocchi.filter((b) => b.fine > INIZIO_LINEA);
  return (
    <>
      <TestaGiornata
        sotto={
          blocchi.length
            ? `${blocchi.length} ${blocchi.length === 1 ? "blocco" : "blocchi"} · ${durata(st.pianificate)} pianificate · tocca per aprire`
            : "Niente in agenda con un orario. Giornata libera."
        }
      />
      {interi.length > 0 && (
        <p className={s.interi}>
          <b>Tutto il giorno:</b> {interi.join(", ")}
        </p>
      )}
      <div className={s.scorri} ref={scorri}>
        <div className={s.linea} style={{ width: (FINE_LINEA - INIZIO_LINEA) * larghezzaOra }}>
          {Array.from({ length: FINE_LINEA - INIZIO_LINEA }, (_, i) => (
            <div key={i} className={s.ora} style={{ left: i * larghezzaOra }}>
              {String(INIZIO_LINEA + i).padStart(2, "0")}:00
            </div>
          ))}
          {visibili.map((b) => {
            const da = Math.max(INIZIO_LINEA, b.inizio);
            return (
              <Link
                prefetch={false}
                key={b.id}
                href={b.href}
                className={s.blocco}
                data-passato={b.fine <= ora}
                style={{
                  "--c": b.colore,
                  left: (da - INIZIO_LINEA) * larghezzaOra + 2,
                  width: Math.max(44, (b.fine - da) * larghezzaOra - 4),
                } as CSSProperties}
              >
                {b.titolo}
                <small>
                  {hm(b.inizio)}–{hm(b.fine)} · {b.tipo === "evento" ? "Agenda" : "Allenamento"}
                </small>
              </Link>
            );
          })}
          {ora >= INIZIO_LINEA && (
            <div className={s.adesso} style={{ left: (ora - INIZIO_LINEA) * larghezzaOra }} aria-hidden="true">
              <span>{hm(ora)}</span>
            </div>
          )}
        </div>
      </div>
      <p className={s.sotto} style={{ marginTop: 8 }}>
        Ore piene
      </p>
      <div className={s.piene} aria-hidden="true">
        {piene.map((v, i) => (
          <i
            key={i}
            style={{
              height: `${Math.max(14, v * 100)}%`,
              background: v > 0 ? (blocchi.find((b) => b.inizio < INIZIO_LINEA + i + 1 && b.fine > INIZIO_LINEA + i)?.colore ?? undefined) : undefined,
            }}
          />
        ))}
      </div>
      <div className={s.statistiche}>
        <Statistica colore="var(--lp-blue)" etichetta="Pianificato" valore={durata(st.pianificate)} />
        <Statistica colore="var(--lp-green)" etichetta="Tempo libero" valore={durata(st.libero)} />
        <Statistica colore="var(--lp-violet)" etichetta="Fatto finora" valore={durata(st.fatte)} />
        <Statistica colore="var(--lp-orange)" etichetta="Rimasti oggi" valore={`${st.rimasti} ${st.rimasti === 1 ? "blocco" : "blocchi"}`} />
      </div>
    </>
  );
}

function TestaGiornata({ sotto }: { sotto: string }) {
  return (
    <div className={s.cardTesta}>
      <span className={s.icona}>
        <CalendarDays size={22} aria-hidden="true" />
      </span>
      <div>
        <h2 className={s.cardTitolo}>La tua giornata</h2>
        <p className={s.cardSotto}>{sotto}</p>
      </div>
      <Link prefetch={false} href="/agenda" className={s.cardAzione} style={{ color: "var(--lp-blue)" }}>
        Agenda
      </Link>
    </div>
  );
}

function Statistica({ colore, etichetta, valore }: { colore: string; etichetta: string; valore: string }) {
  return (
    <div className={s.statistica} style={{ "--c": colore } as CSSProperties}>
      <span>{etichetta}</span>
      <b>{valore}</b>
    </div>
  );
}

function ChiudiGiornata({ umore, oggi }: { umore: number | null; oggi: string }) {
  const u = umore ? UMORI[umore - 1] : null;
  return (
    <div className={s.cardTesta} style={{ marginBottom: 0, alignItems: "center" }}>
      <span className={s.icona} style={u ? { background: u.colore, color: "#fff" } : undefined}>
        <Moon size={22} aria-hidden="true" />
      </span>
      <div>
        <h2 className={s.cardTitolo}>{u ? `Giornata: ${u.etichetta.toLowerCase()}` : "Chiudi la giornata"}</h2>
        <p className={s.cardSotto}>{u ? "Segnata nel diario. Puoi cambiarla quando vuoi." : "Un colore per com'è andata, due righe se ti va."}</p>
      </div>
      <Link prefetch={false} href={`/oggi/diario?giorno=${oggi}#giorno`} className={s.cardAzione} style={{ color: "var(--lp-green)" }}>
        {u ? "Apri" : "Segna"}
      </Link>
    </div>
  );
}
