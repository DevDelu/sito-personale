"use client";

import { useMemo, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, PiggyBank, Plus, ReceiptText, Wallet } from "lucide-react";
import { RecurringCard } from "@/components/spese/RecurringCard";
import { calendario, impacchetta, infoMese, perCategoria, type MovimentoMese } from "@/lib/spese/mese";
import { ritmoBudget } from "@/lib/spese/budget";
import { alMese, progresso, type Obiettivo } from "@/lib/oggi/vita";
import type { Ricorrente } from "@/lib/spese/ricorrenti";
import type { Categoria, Deposito, Spesa } from "@/lib/types";
import type { Range } from "@/components/spese/FilterBar";
import s from "@/components/oggi/giornata.module.css";
import m from "./mese.module.css";

// recharts pesa ~400KB: arriva dopo il resto della pagina, con lo spazio già riservato.
const ChartsSection = dynamic(() => import("@/components/spese/ChartsSection").then((x) => x.ChartsSection), {
  ssr: false,
  loading: () => <div className="card h-72 animate-pulse" role="status" aria-label="Carico i grafici" />,
});

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const euro0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const giornoCorto = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const giornoLungo = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const ieri = (oggi: string) => new Date(Date.parse(`${oggi}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const LETTERE = ["L", "M", "M", "G", "V", "S", "D"];

export function SpeseMese({
  mese,
  oggi,
  spese,
  depositi,
  categorie,
  budget,
  salvadanaio,
  ricorrenti,
  ultimoCaricamento,
}: {
  mese: string;
  oggi: string;
  spese: Spesa[];
  depositi: Deposito[];
  categorie: Categoria[];
  budget: number | null;
  salvadanaio: Obiettivo | null;
  ricorrenti: { attive: Ricorrente[]; nascoste: Ricorrente[]; modificabili: boolean };
  ultimoCaricamento: { testo: string; inRitardo: boolean } | null;
}) {
  const info = infoMese(mese);
  const corrente = mese === oggi.slice(0, 7);
  const [filtro, setFiltro] = useState<{ tipo: "categoria" | "giorno"; valore: string } | null>(null);
  const [categorieList, setCategorieList] = useState(categorie);

  const movimenti = spese as MovimentoMese[];
  const speso = useMemo(() => Math.round(spese.reduce((t, x) => t + x.importo, 0) * 100) / 100, [spese]);
  const entrate = useMemo(() => Math.round(depositi.reduce((t, x) => t + x.importo, 0) * 100) / 100, [depositi]);
  const cats = useMemo(() => perCategoria(movimenti), [movimenti]);
  const cal = useMemo(() => calendario(mese, movimenti, oggi), [mese, movimenti, oggi]);
  const bolle = useMemo(() => impacchetta(cats.slice(0, 10).map((c) => ({ id: c.id, valore: c.totale })), 320, 250, 6), [cats]);
  // Il ritmo del budget vale per il mese in corso; per un mese passato conta il totale.
  const ritmo = budget ? ritmoBudget(budget, speso, corrente ? oggi : info.fine) : null;
  const risparmiato = entrate > 0 ? Math.round(((entrate - speso) / entrate) * 100) : null;

  // Senza filtri si vede solo l'ultimo giorno con movimenti (oggi, se ce ne sono):
  // l'elenco completo sta in Gestione.
  const ultimoGiorno = useMemo(() => movimenti.reduce((u, x) => (x.data > u ? x.data : u), ""), [movimenti]);
  const giornoScelto = filtro?.tipo === "giorno" ? filtro.valore : filtro ? null : ultimoGiorno;
  const elenco = useMemo(
    () =>
      movimenti
        .filter((x) => (giornoScelto !== null ? x.data === giornoScelto : (x.categoria_id ?? "senza") === filtro?.valore))
        .sort((a, b) => b.data.localeCompare(a.data)),
    [movimenti, giornoScelto, filtro]
  );
  const titoloElenco =
    giornoScelto === null
      ? (cats.find((c) => c.id === filtro?.valore)?.nome ?? "")
      : !giornoScelto
        ? "Movimenti"
        : giornoScelto === oggi
          ? "Movimenti di oggi"
          : giornoScelto === ieri(oggi)
            ? "Movimenti di ieri"
            : giornoLungo.format(new Date(`${giornoScelto}T00:00:00Z`));
  const totaleElenco = elenco.reduce((t, x) => t + x.importo, 0);
  const scegli = (tipo: "categoria" | "giorno", valore: string) =>
    setFiltro((f) => (f && f.tipo === tipo && f.valore === valore ? null : { tipo, valore }));

  return (
    <div className={s.home}>
      <header data-fb-area="spese.overview.filtri" className={m.testa}>
        <div>
          <h2 className={`${m.titolo} hidden md:block`}>Dove vanno i soldi</h2>
          <p className={m.sottotitolo}>
            <span className="first-letter:uppercase">{info.nome}</span>: tocca una bolla o un giorno per vedere le spese.
          </p>
          {ultimoCaricamento && (
            <p className={m.sottotitolo} style={{ marginTop: 2 }}>
              {ultimoCaricamento.inRitardo ? (
                <Link prefetch={false} href="/spese/importa" style={{ color: "var(--lp-blue)", fontWeight: 600 }}>
                  {ultimoCaricamento.testo} · carica ora
                </Link>
              ) : (
                ultimoCaricamento.testo
              )}
            </p>
          )}
        </div>
        <nav className={m.mesi} aria-label="Cambia mese">
          <Link prefetch={false} href={`/spese?mese=${info.prima}`} aria-label="Mese prima">
            <ChevronLeft size={20} aria-hidden="true" />
          </Link>
          {corrente ? (
            <span aria-hidden="true">
              <ChevronRight size={20} />
            </span>
          ) : (
            <Link prefetch={false} href={info.dopo === oggi.slice(0, 7) ? "/spese" : `/spese?mese=${info.dopo}`} aria-label="Mese dopo">
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          )}
        </nav>
      </header>
      <div className={m.pagina}>
        <div className={m.colonna}>
          <section data-fb-area="spese.overview.riepilogo" className={`${s.card} ${s.entra}`}>
            <div className={m.totali}>
              <div>
                <span className={s.sotto}>Speso</span>
                <div className={s.valore} style={{ fontSize: 40, marginTop: 2 }}>
                  <span className="importo">{euro.format(speso)}</span>
                </div>
              </div>
              <div>
                <span className={s.sotto}>Entrate</span>
                <div className={s.valore} style={{ fontSize: 30, marginTop: 2, color: "var(--lp-green)" }}>
                  <span className="importo">{euro0.format(entrate)}</span>
                </div>
              </div>
            </div>
            <div className={m.totali} style={{ marginTop: 14, alignItems: "center" }}>
              <div>
                <span className={s.sotto}>Risparmiato</span>
                <div className={s.valore} style={{ fontSize: 30, marginTop: 2 }}>{risparmiato === null ? "—" : `${risparmiato}%`}</div>
              </div>
              {ritmo && corrente && (
                <span className={m.ritmo} data-sopra={ritmo.scarto > 0}>
                  <span className="importo">
                    {ritmo.scarto > 0 ? "Sopra il ritmo di " : "Sotto il ritmo di "}
                    {euro0.format(Math.abs(ritmo.scarto))}
                  </span>
                </span>
              )}
            </div>
            {ritmo ? (
              <>
                <div className={m.budget} aria-hidden="true">
                  <i style={{ width: `${Math.min(100, ritmo.quota * 100)}%` }} />
                  {corrente && <b style={{ left: `${Math.min(100, (ritmo.attesoAOggi / ritmo.budget) * 100)}%` }} />}
                </div>
                <p className={s.sotto} style={{ marginTop: 8 }}>
                  Budget <span className="importo">{euro0.format(ritmo.budget)}</span>
                  {corrente &&
                    (ritmo.residuo > 0 ? (
                      <>
                        {" "}
                        · <span className="importo">{euro.format(ritmo.perGiorno)}</span> al giorno da qui a fine mese
                      </>
                    ) : (
                      " · superato"
                    ))}
                </p>
              </>
            ) : (
              <p className={s.sotto} style={{ marginTop: 10 }}>
                <Link prefetch={false} href="/impostazioni" style={{ color: "var(--lp-blue)", fontWeight: 600 }}>
                  Imposta un budget
                </Link>{" "}
                per vedere quanto puoi spendere al giorno.
              </p>
            )}
          </section>

          <section data-fb-area="spese.overview.categorie" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-red)", animationDelay: "60ms" } as CSSProperties}>
            <div className={s.cardTesta}>
              <span className={s.icona}>
                <LayoutGrid size={22} aria-hidden="true" />
              </span>
              <div>
                <h2 className={s.cardTitolo}>Per categoria</h2>
                <p className={s.cardSotto}>Più grande la bolla, più spendi lì.</p>
              </div>
            </div>
            {bolle.length === 0 ? (
              <p className={s.vuoto}>Nessuna spesa in questo mese.</p>
            ) : (
              <div className={m.bolle}>
                {bolle.map((b, i) => {
                  const c = cats.find((x) => x.id === b.id)!;
                  const scelta = filtro?.tipo === "categoria" && filtro.valore === c.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={m.bolla}
                      aria-pressed={scelta}
                      style={{
                        left: `${(b.x / 320) * 100}%`,
                        top: `${(b.y / 250) * 100}%`,
                        width: `${((b.r * 2) / 320) * 100}%`,
                        background: c.colore,
                        animationDelay: `${i * 50}ms`,
                      }}
                      onClick={() => scegli("categoria", c.id)}
                    >
                      {b.r > 26 && <span className={m.bollaNome}>{c.nome}</span>}
                      {b.r > 18 && <span className={`${m.bollaValore} importo`}>{euro0.format(c.totale)}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {salvadanaio && (
            <section data-fb-area="spese.overview.salvadanaio" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-green)", animationDelay: "180ms" } as CSSProperties}>
              <Salvadanaio o={salvadanaio} oggi={oggi} />
            </section>
          )}
        </div>
        <div className={m.colonna}>
          <section data-fb-area="spese.overview.calendario" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-blue)", animationDelay: "100ms" } as CSSProperties}>
            <div className={s.cardTesta}>
              <span className={s.icona}>
                <CalendarDays size={22} aria-hidden="true" />
              </span>
              <div>
                <h2 className={s.cardTitolo}>Giorno per giorno</h2>
                <p className={s.cardSotto}>Più rosso = più speso. Verde = zero spese.</p>
              </div>
            </div>
            <div className={m.calendario}>
              {LETTERE.map((l, i) => (
                <b key={i}>{l}</b>
              ))}
              {Array.from({ length: cal.vuote }, (_, i) => (
                <span key={`v${i}`} />
              ))}
              {cal.celle.map((c) => (
                <button
                  key={c.data}
                  type="button"
                  disabled={c.futuro}
                  aria-pressed={filtro?.tipo === "giorno" && filtro.valore === c.data}
                  data-zero={!c.futuro && c.totale === 0}
                  data-oggi={c.data === oggi}
                  style={c.totale > 0 ? { background: `color-mix(in srgb, var(--lp-red) ${Math.round(18 + c.intensita * 72)}%, var(--lp-card))` } : undefined}
                  aria-label={`${c.giorno}: ${c.totale > 0 ? "spese" : "nessuna spesa"}`}
                  onClick={() => scegli("giorno", c.data)}
                >
                  {c.giorno}
                </button>
              ))}
            </div>
            <p className={s.sotto} style={{ marginTop: 10 }}>
              {cal.senzaSpese === 0 ? "Nessun giorno senza spese, per ora." : `${cal.senzaSpese} ${cal.senzaSpese === 1 ? "giorno" : "giorni"} senza spese${corrente ? " finora" : ""}.`}
            </p>
          </section>

          <section data-fb-area="spese.overview.movimenti" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-amber)", animationDelay: "140ms" } as CSSProperties}>
            <div className={s.cardTesta}>
              <span className={s.icona}>
                <ReceiptText size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className={s.cardTitolo}><span className="inline-block first-letter:uppercase">{titoloElenco}</span></h2>
                <p className={s.cardSotto}>
                  {elenco.length} · <span className="importo">{euro.format(totaleElenco)}</span>
                </p>
              </div>
              {filtro ? (
                <button type="button" className={s.cardAzione} style={{ color: "var(--lp-amber)", minHeight: 44 }} onClick={() => setFiltro(null)}>
                  Togli filtro
                </button>
              ) : (
                <Link prefetch={false} href="/spese/gestione" className={s.cardAzione} style={{ color: "var(--lp-amber)" }}>
                  Vedi tutti
                </Link>
              )}
            </div>
            {elenco.length === 0 ? (
              <p className={s.vuoto}>Nessun movimento.</p>
            ) : (
              <ul className={s.movimenti}>
                {elenco.slice(0, 40).map((x) => (
                  <li key={x.id} data-fb-entita={`movimento:${x.id}`}>
                    <Link prefetch={false} href="/spese/gestione" className={s.movimento}>
                      <span className={s.pallino} style={{ background: x.categoria_colore ?? "var(--cat-altro)" }} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className={`${s.movimentoTitolo} block`}>{x.titolo || x.descrizione || "Movimento"}</span>
                        <span className={s.sotto}>
                          {giornoCorto.format(new Date(`${x.data}T00:00:00Z`))} · {x.categoria_nome ?? "Senza categoria"}
                        </span>
                      </span>
                      <span className={s.movimentoImporto}>
                        <span className="importo">−{euro.format(x.importo)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {elenco.length > 40 && (
              <Link prefetch={false} href="/spese/gestione" className={s.sotto} style={{ display: "block", marginTop: 8 }}>
                Altri {elenco.length - 40} in Gestione
              </Link>
            )}
            <Link prefetch={false} href="/spese/nuovo" className={s.pulsante}>
              <Plus size={18} aria-hidden="true" /> Aggiungi una spesa
            </Link>
          </section>

          <div data-fb-area="spese.overview.ricorrenti" className="contents">
            <RecurringCard ricorrenti={ricorrenti.attive} nascoste={ricorrenti.nascoste} modificabili={ricorrenti.modificabili} />
          </div>
        </div>
      </div>

      <div data-fb-area="spese.overview.grafici" className={m.grafici}>
        <ChartsSection
          spese={spese}
          categorieList={categorieList}
          depositi={depositi}
          range={{ from: info.inizio, to: corrente ? oggi : info.fine, preset: null } satisfies Range}
          onCategoriaCreata={(nuova) =>
            setCategorieList((prev) => (prev.some((c) => c.id === nuova.id) ? prev : [...prev, nuova].sort((a, b) => a.nome.localeCompare(b.nome))))
          }
        />
      </div>
    </div>
  );
}

function Salvadanaio({ o, oggi }: { o: Obiettivo; oggi: string }) {
  const p = progresso(o);
  const mensile = alMese(o, oggi);
  return (
    <>
      <div className={s.cardTesta}>
        <span className={s.icona}>
          <PiggyBank size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className={s.cardTitolo}>{o.nome}</h2>
          <p className={s.cardSotto}>
            {mensile ? (
              <>
                <span className="importo">{euro0.format(mensile)}</span> al mese per arrivarci
              </>
            ) : (
              "Il tuo salvadanaio"
            )}
          </p>
        </div>
        <span className={s.cardAzione} style={{ color: "var(--lp-green)", fontFamily: "var(--lp-serif)", fontSize: 26, fontWeight: 400 }}>
          {Math.round(p * 100)}%
        </span>
      </div>
      <div className={m.barattolo} aria-hidden="true">
        <i style={{ height: `${Math.max(6, p * 100)}%` }} />
        <span className={`${m.etichetta} importo`}>
          {euro0.format(o.accumulato)}
          <small>di {euro0.format(o.target ?? 0)}</small>
        </span>
      </div>
      <Link prefetch={false} href="/oggi/obiettivi" className={s.pulsante}>
        <Wallet size={18} aria-hidden="true" /> Metti da parte
      </Link>
    </>
  );
}
