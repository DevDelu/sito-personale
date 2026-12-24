"use client";

import { TestataFoglio } from "@/components/ui/Comandi";
import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChartPie, SlidersHorizontal } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { mappaColoriCategorie } from "@/lib/category-palette";
import { resolveCategoryColor } from "@/lib/category-style";
import { categorieOrdinatePerTotale, formatCurrency } from "@/lib/spese-utils";
import { fettaIn, fette, percento } from "@/lib/spese/torta";
import type { Categoria, Deposito, Spesa } from "@/lib/types";
import { TransactionDetailModal } from "./TransactionDetailModal";
import { depositoToItem, spesaToItem, type TransactionListItem } from "./TransactionList";
import s from "@/components/oggi/giornata.module.css";
import c from "./categorie.module.css";

type Tipo = "spesa" | "entrata" | "entrambi";
const TIPI: { id: Tipo; etichetta: string }[] = [
  { id: "spesa", etichetta: "Uscite" },
  { id: "entrata", etichetta: "Entrate" },
  { id: "entrambi", etichetta: "Tutto" },
];
const SENZA = "Senza categoria";
const giornoCorto = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const R = 80;
const GIRO = 2 * Math.PI * R;
const SPAZIO = 3; // tra una fetta e l'altra, in unità del disegno

// Ciambella da toccare (o scorrere col dito) più l'elenco di tutte le categorie:
// ogni riga si apre sulle sue spese. Fetta e riga scelte sono sempre la stessa.
export function MovimentiPerCategoria({
  spese,
  depositi,
  categorie,
  onCategoriaCreata,
}: {
  spese: Spesa[];
  depositi: Deposito[];
  categorie: Categoria[];
  onCategoriaCreata: (nuova: Categoria) => void;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState<Tipo>("spesa");
  const [filtro, setFiltro] = useState<string[]>([]); // vuoto = tutte
  const [scelta, setScelta] = useState<string | null>(null);
  const [apriFiltro, setApriFiltro] = useState(false);
  const [dettaglio, setDettaglio] = useState<TransactionListItem | null>(null);
  const trascina = useRef(false);

  const delTipo = useMemo(
    () => [...(tipo === "entrata" ? [] : spese.map(spesaToItem)), ...(tipo === "spesa" ? [] : depositi.map(depositoToItem))],
    [spese, depositi, tipo]
  );
  const tutte = useMemo(() => categorieOrdinatePerTotale(delTipo), [delTipo]);
  const voci = useMemo(() => (filtro.length ? tutte.filter((x) => filtro.includes(x.nome)) : tutte), [tutte, filtro]);
  const movimenti = useMemo(() => {
    const m = new Map<string, TransactionListItem[]>();
    for (const x of [...delTipo].sort((a, b) => b.data.localeCompare(a.data))) {
      const nome = x.categoria_nome ?? SENZA;
      m.set(nome, [...(m.get(nome) ?? []), x]);
    }
    return m;
  }, [delTipo]);
  const colori = useMemo(() => mappaColoriCategorie(categorie), [categorie]);
  const colore = (x: { nome: string; colore: string | null }) => colori.get(x.nome) ?? resolveCategoryColor(x.nome, x.colore);

  const totale = voci.reduce((t, x) => t + x.totale, 0);
  const giro = useMemo(() => fette(voci), [voci]);
  const attiva = voci.find((x) => x.nome === scelta) ?? null;
  const nMov = attiva ? (movimenti.get(attiva.nome)?.length ?? 0) : voci.reduce((n, x) => n + (movimenti.get(x.nome)?.length ?? 0), 0);

  function sotto(e: PointerEvent<SVGSVGElement>): string | null {
    const b = e.currentTarget.getBoundingClientRect();
    const unita = b.width / 2 / (100 / R); // il riquadro va da -100 a 100
    return fettaIn((e.clientX - b.left - b.width / 2) / unita, (e.clientY - b.top - b.height / 2) / unita, giro, 0.6, 1.25);
  }

  return (
    <>
    <section data-fb-area="spese.overview.torta" className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-violet)" } as CSSProperties}>
      <div className={s.cardTesta}>
        <span className={s.icona}>
          <ChartPie size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 className={s.cardTitolo}>Movimenti per categoria</h2>
          <p className={s.cardSotto}>Tocca o scorri la ciambella.</p>
        </div>
      </div>

      <div className={c.comandi}>
        <div className={c.tipi} role="group" aria-label="Quali movimenti">
          {TIPI.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tipo === t.id}
              onClick={() => {
                setTipo(t.id);
                // Uscite ed entrate hanno categorie diverse: filtro e scelta non valgono più.
                setFiltro([]);
                setScelta(null);
              }}
            >
              {t.etichetta}
            </button>
          ))}
        </div>
        <button type="button" className={c.filtro} data-attivo={filtro.length > 0} aria-haspopup="dialog" onClick={() => setApriFiltro(true)}>
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span className="truncate">{filtro.length === 0 ? "Tutte" : filtro.length === 1 ? filtro[0] : `${filtro.length} categorie`}</span>
        </button>
      </div>

      {voci.length === 0 ? (
        <p className={s.vuoto}>Nessun movimento in questo mese.</p>
      ) : (
        <>
          <div className={c.torta}>
            <svg
              viewBox="-100 -100 200 200"
              role="img"
              aria-label="Ciambella delle categorie: i dettagli sono nell'elenco sotto"
              onPointerDown={(e) => {
                const nome = sotto(e);
                trascina.current = nome !== null;
                setScelta((prima) => (nome === null || nome === prima ? null : nome));
              }}
              onPointerMove={(e) => {
                if (!trascina.current || (e.pointerType === "mouse" && e.buttons === 0)) return;
                const nome = sotto(e);
                // Un dito che trema non deve riaccendere la fetta appena spenta: conta solo se cambia.
                if (nome) setScelta((prima) => (prima === null || prima === nome ? prima : nome));
              }}
              onPointerUp={() => (trascina.current = false)}
              onPointerCancel={() => (trascina.current = false)}
            >
              {giro.map((f) => {
                const v = voci.find((x) => x.nome === f.nome)!;
                const lungo = Math.max(1, (f.a - f.da) * GIRO - (giro.length > 1 ? SPAZIO : 0));
                return (
                  <circle
                    key={f.nome}
                    r={R}
                    fill="none"
                    stroke={colore(v)}
                    strokeDasharray={`${lungo} ${GIRO - lungo}`}
                    strokeDashoffset={-f.da * GIRO}
                    transform="rotate(-90)"
                    className={c.fetta}
                    data-stato={attiva ? (attiva.nome === f.nome ? "scelta" : "spenta") : undefined}
                  />
                );
              })}
            </svg>
            <div className={c.centro} key={attiva?.nome ?? "tutto"}>
              <span className={c.centroNome}>{attiva ? attiva.nome : "Totale"}</span>
              <span className={`${c.centroValore} importo`}>{formatCurrency(attiva ? attiva.totale : totale)}</span>
              <span className={s.sotto}>
                {attiva ? `${percento(attiva.totale, totale)} · ` : ""}
                {nMov} {nMov === 1 ? "movimento" : "movimenti"}
              </span>
            </div>
          </div>

          <ul className={c.elenco}>
            {voci.map((v, i) => {
              const aperta = scelta === v.nome;
              const righe = movimenti.get(v.nome) ?? [];
              return (
                <li key={v.nome} style={{ "--k": colore(v) } as CSSProperties} data-aperta={aperta}>
                  <button type="button" className={c.riga} aria-expanded={aperta} onClick={() => setScelta(aperta ? null : v.nome)}>
                    <span className={c.punto} aria-hidden="true" />
                    <span className={c.nome}>{v.nome}</span>
                    <span className={`${c.importo} importo`}>{formatCurrency(v.totale)}</span>
                    <span className={c.quota}>{percento(v.totale, totale)}</span>
                    <ChevronDown size={17} aria-hidden="true" className={c.freccia} />
                    <span className={c.barra} aria-hidden="true">
                      <i style={{ width: `${Math.max(1.5, (v.totale / totale) * 100)}%`, animationDelay: `${Math.min(i, 8) * 40}ms` }} />
                    </span>
                  </button>
                  {aperta && (
                    <ul className={c.spese}>
                      {righe.map((x) => (
                        <li key={x.id} data-fb-entita={`transazione:${x.id}`}>
                          <button type="button" onClick={() => setDettaglio(x)}>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{x.titolo || x.descrizione || "Movimento"}</span>
                              <span className={s.sotto}>{giornoCorto.format(new Date(`${x.data}T00:00:00Z`))}</span>
                            </span>
                            <span className={c.speseImporto}>
                              <span className="importo">
                                {x.tipo === "entrata" ? "+" : "−"}
                                {formatCurrency(x.importo)}
                              </span>
                              <span className={s.sotto}>{percento(x.importo, v.totale)}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

    </section>

      {/* Fuori dalla card: il suo vetro (backdrop-filter) terrebbe i fogli dentro i suoi bordi. */}
      {apriFiltro && (
        <Sheet onClose={() => setApriFiltro(false)} className="max-w-md p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="spese.overview.filtro-categorie">
          <div className="mb-3">
            <TestataFoglio titolo="Quali categorie" onIndietro={() => setApriFiltro(false)}>
              <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold text-accent disabled:opacity-40" disabled={filtro.length === 0} onClick={() => setFiltro([])}>
              Mostra tutte
            </button>
            </TestataFoglio>
          </div>
          <ul className={`${s.tema} ${c.scelte}`}>
            {tutte.map((x) => {
              const dentro = filtro.includes(x.nome);
              return (
                <li key={x.nome} style={{ "--k": colore(x) } as CSSProperties}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={dentro}
                    onClick={() => {
                      setScelta(null);
                      setFiltro((f) => (dentro ? f.filter((n) => n !== x.nome) : [...f, x.nome]));
                    }}
                  >
                    <span className={c.spunta} aria-hidden="true">
                      {dentro && <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className={c.nome}>{x.nome}</span>
                    <span className="importo text-[15px] text-muted">{formatCurrency(x.totale)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn-primary mt-4 min-h-[48px] w-full" onClick={() => setApriFiltro(false)}>
            Fatto
          </button>
        </Sheet>
      )}

      {dettaglio && (
        <TransactionDetailModal
          transazione={dettaglio}
          categorie={categorie}
          onClose={() => setDettaglio(null)}
          onCategoriaCreata={onCategoriaCreata}
          onChanged={() => router.refresh()}
        />
      )}
    </>
  );
}
