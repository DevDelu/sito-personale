"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { controllaTutte, mesiMancanti, nomeMese, ordina } from "@/lib/buste-paga/controlli";
import { buoni, calcolaKpi, contributi, giorniMalattia, MENSILITA, noteAutomatiche, ral, SOGLIA_WELFARE, tasse, tfr } from "@/lib/buste-paga/kpi";
import type { Busta, NotaBusta, Rateo } from "@/lib/buste-paga/tipi";
import { AndamentoKpi, type Serie } from "./AndamentoKpi";
import { CaricaBuste } from "./CaricaBuste";
import { DettaglioBusta } from "./DettaglioBusta";
import { NoteBusta } from "./NoteBusta";
import { chiave, conta, decimale, euro, titoloBusta } from "./testi";

const mensile = (fn: (b: Busta) => number) => (b: Busta) => (b.tipo === "mensile" ? fn(b) : null);

const SERIE = {
  netto: { titolo: "Netto", valore: (b) => b.netto, formato: (n) => euro(n), importo: true },
  ral: { titolo: "RAL", valore: ral, formato: (n) => euro(n), importo: true },
  tasse: { titolo: "Tasse", valore: tasse, formato: (n) => euro(n, 2), importo: true },
  contributi: { titolo: "Contributi", valore: contributi, formato: (n) => euro(n, 2), importo: true },
  ferie: { titolo: "Ferie rimaste", valore: (b) => b.ferie?.saldo ?? null, formato: (n) => conta(n, "giorno", "giorni"), importo: false },
  permessi: { titolo: "Permessi rimasti", valore: (b) => b.permessi?.saldo ?? null, formato: (n) => conta(n, "ora", "ore"), importo: false },
  lavorati: { titolo: "Giorni lavorati", valore: (b) => b.presenze?.giorniLavorati ?? null, formato: (n) => conta(n, "giorno", "giorni"), importo: false },
  malattia: { titolo: "Malattia", valore: mensile(giorniMalattia), formato: (n) => conta(n, "giorno", "giorni"), importo: false },
  tfr: { titolo: "TFR", valore: tfr, formato: (n) => euro(n), importo: true },
  buoni: { titolo: "Buoni pasto", valore: mensile(buoni), formato: (n) => euro(n), importo: true },
} satisfies Record<string, Serie>;
type NomeSerie = keyof typeof SERIE;

const COLORE = { "In banca": "var(--accent)", Tasse: "color-mix(in srgb, var(--accent) 48%, var(--surface))", Contributi: "var(--app-velo-forte)" };
const SERIF = { fontFamily: "var(--app-serif)" };

export function BustePaga({ buste, note }: { buste: Busta[]; note: NotaBusta[] }) {
  const ordinate = useMemo(() => ordina(buste), [buste]);
  const avvisi = useMemo(() => controllaTutte(buste), [buste]);
  const mancanti = useMemo(() => mesiMancanti(buste), [buste]);
  const [scelta, setScelta] = useState<string | null>(null);
  const [serie, setSerie] = useState<NomeSerie | null>(null);
  const [dettaglio, setDettaglio] = useState(false);
  const [confermando, setConfermando] = useState(false);

  // Si parte dall'ultima busta mensile: la tredicesima ha pochi dati.
  const trovata = ordinate.findIndex((b) => chiave(b) === scelta);
  const ultimaMensile = ordinate.findLastIndex((b) => b.tipo === "mensile");
  const i = trovata >= 0 ? trovata : ultimaMensile >= 0 ? ultimaMensile : ordinate.length - 1;
  const b = ordinate[i];
  const carica = <CaricaBuste key="carica" buste={buste} onLettura={setConfermando} />;
  if (!b || confermando) return carica;

  const k = calcolaKpi(ordinate, i);
  const anno = b.mese.slice(0, 4);
  // Quelli di questo mese sono già nelle note.
  const altrove = avvisi.filter((a) => a.livello !== "nota" && chiave(a) !== chiave(b));
  const vai = (n: number) => setScelta(chiave(ordinate[n]));

  return (
    <>
      <nav aria-label="Scegli la busta" className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Busta precedente" disabled={i === 0} onClick={() => vai(i - 1)} className="btn-icon h-11 w-11 disabled:opacity-30">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p aria-live="polite" className="text-[22px]" style={SERIF}>
          {titoloBusta(b)}
        </p>
        <button type="button" aria-label="Busta successiva" disabled={i === ordinate.length - 1} onClick={() => vai(i + 1)} className="btn-icon h-11 w-11 disabled:opacity-30">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </nav>

      {(altrove.length > 0 || mancanti.length > 0) && (
        <section data-fb-area="altro.buste-paga.avvisi" className="card flex flex-col gap-2 p-4">
          <h2 className="flex items-center gap-2 text-[19px]">
            <TriangleAlert className="h-5 w-5 shrink-0 text-spesa" aria-hidden="true" />
            Da guardare
          </h2>
          {altrove.map((a) => (
            <button key={`${chiave(a)}-${a.titolo}`} type="button" onClick={() => setScelta(chiave(a))} className="flex min-h-11 items-center gap-2 text-left text-[15px]">
              <span className="min-w-0 flex-1">
                {titoloBusta(a)}: {a.titolo.charAt(0).toLowerCase() + a.titolo.slice(1)}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </button>
          ))}
          {mancanti.length > 0 && <p className="text-[15px] text-muted">Mancano le buste di {mancanti.map(nomeMese).join(", ")}.</p>}
        </section>
      )}

      <section data-fb-area="altro.buste-paga.soldi" className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Soldi">
        <div className="card col-span-2 flex flex-col gap-1 p-4">
          <button type="button" onClick={() => setSerie("netto")} className="flex flex-col gap-1 text-left">
            <Nome>Arrivato in banca</Nome>
            <span className="importo text-[46px] leading-none tabular-nums" style={SERIF}>
              {euro(k.netto)}
            </span>
          </button>
          <p className="text-[13px] text-muted">
            {k.variazione ? (
              <>
                <span className={`importo font-semibold ${k.variazione.importo < 0 ? "text-spesa" : "text-entrata"}`}>
                  {k.variazione.importo < 0 ? "−" : "+"}
                  {euro(Math.abs(k.variazione.importo))}
                </span>{" "}
                rispetto a {titoloBusta(k.variazione.rispettoA).toLowerCase()}
              </>
            ) : (
              "La prima busta caricata"
            )}
          </p>
          <div className="my-2 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {k.quote.map((q) => (
              <span key={q.nome} style={{ width: `${q.percento}%`, background: COLORE[q.nome] }} />
            ))}
          </div>
          <dl className="flex flex-col gap-1.5 text-[15px]">
            {k.quote.map((q) => (
              <div key={q.nome} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COLORE[q.nome] }} aria-hidden="true" />
                <dt className="flex-1">{q.nome}</dt>
                <dd className="tabular-nums">{decimale(q.percento)}%</dd>
              </div>
            ))}
          </dl>
        </div>

        <button type="button" onClick={() => setSerie("ral")} className="card col-span-2 flex flex-col gap-1 p-4 text-left">
          <Nome>RAL</Nome>
          <span className="importo text-[36px] leading-tight tabular-nums" style={SERIF}>
            {k.ral === null ? "–" : euro(k.ral)}
          </span>
          {b.lordo !== null && (
            <span className="text-[13px] text-muted">
              <span className="importo">{euro(b.lordo, 2)}</span> lordi per {MENSILITA} mensilità
            </span>
          )}
          {k.ral !== null && k.ralPrima !== null && (
            <span className="text-[13px] text-muted">
              <span className={`font-semibold ${k.ral < k.ralPrima ? "text-spesa" : "text-entrata"}`}>
                {k.ral < k.ralPrima ? "−" : "+"}
                {decimale(Math.abs((k.ral / k.ralPrima - 1) * 100))}%
              </span>{" "}
              rispetto a prima, quando era <span className="importo">{euro(k.ralPrima)}</span>
            </span>
          )}
        </button>

        <Card nome="Tasse" valore={euro(k.tasse)} importo onClick={() => setSerie("tasse")}>
          {k.addizionali > 0 ? (
            <>
              di cui <span className="importo">{euro(k.addizionali)}</span> Regione e Comune
            </>
          ) : (
            "solo IRPEF"
          )}
        </Card>
        <Card nome="Contributi" valore={euro(k.contributi)} importo onClick={() => setSerie("contributi")}>
          pensione e cassa integrazione
        </Card>
        <Card nome={`Netto ${anno}`} valore={euro(k.nettoAnno)} importo>
          fino a questa busta
        </Card>
        <Card nome="Media al mese" valore={k.mediaMese === null ? "–" : euro(k.mediaMese)} importo>
          senza tredicesima
        </Card>
      </section>

      <section data-fb-area="altro.buste-paga.tempo" className="flex flex-col gap-3">
        <h2 className="text-[22px]">Tempo</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {k.ferie && <CardRateo nome="Ferie rimaste" r={k.ferie} valore={SERIE.ferie.formato(k.ferie.saldo)} onClick={() => setSerie("ferie")} />}
          {k.permessi && <CardRateo nome="Permessi rimasti" r={k.permessi} valore={SERIE.permessi.formato(k.permessi.saldo)} onClick={() => setSerie("permessi")} />}
          <Card nome="Giorni lavorati" valore={k.giorniLavorati === null ? "–" : String(k.giorniLavorati)} larga onClick={() => setSerie("lavorati")}>
            {b.presenze ? `a ${nomeMese(b.presenze.mese).split(" ")[0]}${k.oreStraordinarie ? `, più ${conta(k.oreStraordinarie, "ora", "ore")} extra` : ""}` : "non indicati in questa busta"}
          </Card>
          <Card nome="Malattia" valore={decimale(k.malattiaAnno)} larga onClick={() => setSerie("malattia")}>
            giorni nelle buste {anno}
          </Card>
        </div>
      </section>

      <section data-fb-area="altro.buste-paga.oltre" className="flex flex-col gap-3">
        <h2 className="text-[22px]">Oltre allo stipendio</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <button type="button" onClick={() => setSerie("tfr")} className="card col-span-2 flex flex-col gap-1 p-4 text-left">
            <Nome>TFR</Nome>
            <Valore importo>{k.tfr === null ? "–" : euro(k.tfr)}</Valore>
            <span className="text-[13px] text-muted">maturato finora</span>
          </button>
          <Card nome="Buoni pasto" valore={euro(k.buoniEuro)} importo onClick={() => setSerie("buoni")}>
            {conta(k.buoniNumero, "buono", "buoni")} nel {anno}
          </Card>
          <Card nome={`Welfare ${anno}`} valore={euro(k.welfare)} importo>
            <span className="mt-0.5 mb-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--app-velo)]" aria-hidden="true">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (k.welfare / SOGLIA_WELFARE) * 100)}%` }} />
            </span>
            su {euro(SOGLIA_WELFARE)} senza tasse
          </Card>
        </div>
      </section>

      <NoteBusta
        key={chiave(b)}
        busta={b}
        automatiche={noteAutomatiche(ordinate, i, avvisi, new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }))}
        mie={note.filter((n) => chiave(n) === chiave(b))}
      />

      <button type="button" onClick={() => setDettaglio(true)} className="card flex min-h-[56px] items-center gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px]">Ogni riga spiegata</span>
          <span className="block text-[13px] text-muted">Cosa vuol dire ogni voce e cosa cambia dal mese prima</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {carica}

      {serie && <AndamentoKpi serie={SERIE[serie]} buste={ordinate} scelta={b} onClose={() => setSerie(null)} />}
      {dettaglio && (
        <DettaglioBusta
          busta={b}
          titolo={titoloBusta(b)}
          precedente={b.tipo === "mensile" ? (ordinate.slice(0, i).findLast((x) => x.tipo === "mensile") ?? null) : null}
          onClose={() => setDettaglio(false)}
        />
      )}
    </>
  );
}

function Nome({ children, apribile = true }: { children: React.ReactNode; apribile?: boolean }) {
  return (
    <span className="flex items-center justify-between gap-1 text-[15px] text-muted">
      {children}
      {apribile && <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />}
    </span>
  );
}

function Valore({ children, importo = false }: { children: React.ReactNode; importo?: boolean }) {
  return (
    <span className={`text-[27px] leading-tight tabular-nums ${importo ? "importo" : ""}`} style={SERIF}>
      {children}
    </span>
  );
}

function Card({ nome, valore, importo = false, larga = false, onClick, children }: { nome: string; valore: string; importo?: boolean; larga?: boolean; onClick?: () => void; children: React.ReactNode }) {
  const classe = `card flex min-w-0 flex-col gap-1 p-4 text-left ${larga ? "md:col-span-2" : ""}`;
  const dentro = (
    <>
      <Nome apribile={!!onClick}>{nome}</Nome>
      <Valore importo={importo}>{valore}</Valore>
      <span className="text-[13px] text-muted">{children}</span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={classe}>
      {dentro}
    </button>
  ) : (
    <div className={classe}>{dentro}</div>
  );
}

const GIRO = 2 * Math.PI * 26;

function CardRateo({ nome, r, valore, onClick }: { nome: string; r: Rateo; valore: string; onClick: () => void }) {
  const totale = r.residuo + r.maturato;
  const resta = totale > 0 ? Math.min(1, Math.max(0, r.saldo / totale)) : 0;
  return (
    <button type="button" onClick={onClick} className="card col-span-2 flex flex-col gap-1 p-4 text-left">
      <Nome>{nome}</Nome>
      <span className="flex items-center gap-3.5">
        <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0" fill="none" strokeWidth="8" aria-hidden="true">
          <circle cx="32" cy="32" r="26" stroke="var(--app-velo)" />
          {resta > 0 && <circle cx="32" cy="32" r="26" stroke="var(--accent)" strokeLinecap="round" strokeDasharray={`${resta * GIRO} ${GIRO}`} transform="rotate(-90 32 32)" />}
        </svg>
        <span className="flex min-w-0 flex-col">
          <Valore>{valore}</Valore>
          <span className="text-[13px] text-muted">
            {decimale(r.goduto)} usati su {decimale(totale)}
            {r.residuo > 0 && `, compresi ${decimale(r.residuo)} dell'anno prima`}
          </span>
        </span>
      </span>
    </button>
  );
}
