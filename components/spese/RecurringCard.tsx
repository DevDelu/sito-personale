"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ListGroup, ListRowButton } from "@/components/ui/ListGroup";
import { formatCurrency } from "@/lib/spese-utils";
import { totaleAnnuo, type Cadenza, type Ricorrente } from "@/lib/spese/ricorrenti";

const RicorrenteSheet = dynamic(() => import("./RicorrenteSheet").then((m) => m.RicorrenteSheet), { ssr: false });

export const ETICHETTA_CADENZA: Record<Cadenza, string> = {
  settimanale: "Ogni settimana",
  mensile: "Ogni mese",
  annuale: "Ogni anno",
};

export function formatDataRicorrente(iso: string): string {
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`)
  );
}

// Uscite che si ripetono, trovate nei movimenti. Toccandone una si vede da quali
// addebiti nasce e si corregge, o si toglie se non c'è più (ricorrenti_correzioni).
export function RecurringCard({
  ricorrenti,
  nascoste,
  modificabili,
}: {
  ricorrenti: Ricorrente[];
  nascoste: Ricorrente[];
  modificabili: boolean;
}) {
  const [aperta, setAperta] = useState<{ r: Ricorrente; nascosta: boolean } | null>(null);
  const [mostraNascoste, setMostraNascoste] = useState(false);
  const alMese = totaleAnnuo(ricorrenti) / 12;

  return (
    <section className="flex flex-col gap-3">
      <div className="card flex flex-col gap-0.5 px-4 py-4">
        <h2 className="text-[22px] font-semibold md:text-lg">Ricorrenti</h2>
        {ricorrenti.length === 0 ? (
          <p className="text-[15px] text-muted md:text-sm">
            Nessuna uscita ricorrente attiva. Radar ne riconosce una dopo tre addebiti regolari con lo stesso titolo e un importo
            simile.
          </p>
        ) : (
          <>
            <span className="text-[13px] text-muted">
              {ricorrenti.length} {ricorrenti.length === 1 ? "attiva" : "attive"}, in media al mese
            </span>
            <span className="importo font-figures text-[32px] font-bold text-spesa md:text-2xl">{formatCurrency(alMese)}</span>
            <span className="text-[13px] text-muted">
              <span className="importo">{formatCurrency(totaleAnnuo(ricorrenti))}</span> in un anno. Tocca una voce per i dettagli o per
              cambiarla.
            </span>
          </>
        )}
      </div>

      {ricorrenti.length > 0 && (
        <ListGroup>
          {ricorrenti.map((r) => (
            <ListRowButton
              key={r.chiave}
              onClick={() => setAperta({ r, nascosta: false })}
              title={r.titolo}
              subtitle={`${ETICHETTA_CADENZA[r.cadenza]} · prossima ${formatDataRicorrente(r.prossimaData)}${r.importoAumentato ? " · aumentata" : ""}`}
              value={
                <span className={`importo${r.importoAumentato ? " text-spesa" : ""}`}>
                  {r.importoAumentato ? "▲ " : ""}
                  {formatCurrency(r.importoTipico)}
                </span>
              }
              chevron
            />
          ))}
        </ListGroup>
      )}

      {nascoste.length > 0 && (
        <button
          type="button"
          className="min-h-11 self-start px-1 text-[15px] font-medium text-accent md:text-sm"
          aria-expanded={mostraNascoste}
          onClick={() => setMostraNascoste((v) => !v)}
        >
          {mostraNascoste ? "Nascondi quelle tolte" : `Tolte dall'elenco (${nascoste.length})`}
        </button>
      )}
      {mostraNascoste && nascoste.length > 0 && (
        <ListGroup>
          {nascoste.map((r) => (
            <ListRowButton
              key={r.chiave}
              onClick={() => setAperta({ r, nascosta: true })}
              title={r.titolo}
              subtitle="Non conta nel totale"
              value={<span className="importo">{formatCurrency(r.importoTipico)}</span>}
              chevron
            />
          ))}
        </ListGroup>
      )}

      <Link prefetch={false} href="/spese/attesi" className="flex min-h-11 items-center self-start px-1 text-[15px] font-medium text-accent md:text-sm">
        Aggiungi una spesa che Radar non ha trovato
      </Link>

      {aperta && (
        <RicorrenteSheet key={aperta.r.chiave} r={aperta.r} nascosta={aperta.nascosta} modificabile={modificabili} onClose={() => setAperta(null)} />
      )}
    </section>
  );
}
