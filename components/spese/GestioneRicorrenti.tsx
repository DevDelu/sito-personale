"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { correggiRicorrente } from "@/app/(private)/spese/ricorrenti-actions";
import { ListGroup, ListRowButton } from "@/components/ui/ListGroup";
import { ERRORE_RETE } from "@/lib/messaggio-errore";
import { formatCurrency } from "@/lib/spese-utils";
import { totaleAnnuo, type GruppoSpese, type Ricorrente } from "@/lib/spese/ricorrenti";
import { mostraToast } from "@/lib/toast/bus";
import { ImportoRicorrente, formatDataRicorrente, sottotitoloRicorrente } from "./RecurringCard";
import { RicorrenteSheet } from "./RicorrenteSheet";

const VUOTA = { nome: null, importo: null, cadenza: null, prossima: null, nascosta: false, aggiunta: false, unita_a: null };

export function GestioneRicorrenti({
  attive,
  nascoste,
  probabili,
  altre,
  modificabili,
  oggi,
  apri,
}: {
  attive: Ricorrente[];
  nascoste: Ricorrente[];
  probabili: GruppoSpese[];
  altre: GruppoSpese[];
  modificabili: boolean;
  oggi: string;
  apri: string | null;
}) {
  const router = useRouter();
  const [aperta, setAperta] = useState<string | null>(apri);
  const [cerca, setCerca] = useState("");
  const [inCorso, setInCorso] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const scelta = aperta ? ([...attive, ...nascoste].find((r) => r.chiave === aperta) ?? null) : null;
  const tutte = useMemo(
    () => [...attive.map((r) => ({ chiave: r.chiave, titolo: r.titolo })), ...[...probabili, ...altre].map((g) => ({ chiave: g.chiave, titolo: g.titolo }))],
    [attive, probabili, altre]
  );
  const q = cerca.trim().toLowerCase();
  const trovate = q.length >= 2 ? [...probabili, ...altre].filter((g) => g.titolo.toLowerCase().includes(q)).slice(0, 20) : [];

  async function decidi(g: GruppoSpese, come: "aggiunta" | "nascosta") {
    setInCorso(g.chiave);
    setErrore(null);
    try {
      const r = await correggiRicorrente({ ...VUOTA, chiave: g.chiave, [come]: true });
      if (r.error) return setErrore(r.error);
      mostraToast({ testo: come === "aggiunta" ? "Aggiunta alle ricorrenti" : "Non la propongo più" });
      router.refresh();
    } catch {
      setErrore(ERRORE_RETE);
    } finally {
      setInCorso(null);
    }
  }

  const riga = (g: GruppoSpese, conNo: boolean) => (
    <li key={g.chiave} className="flex min-h-[56px] items-center gap-2 py-2 pr-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[17px]">{g.titolo}</span>
        <span className="text-[13px] text-muted">
          {g.volte} volte · <span className="importo">{formatCurrency(g.alMese)}</span> al mese · ultima {formatDataRicorrente(g.ultimaData)}
        </span>
      </span>
      {modificabili && (
        <>
          {conNo && (
            <button type="button" disabled={inCorso !== null} onClick={() => void decidi(g, "nascosta")} className="min-h-11 px-2 text-[15px] text-muted">
              No
            </button>
          )}
          <button
            type="button"
            disabled={inCorso !== null}
            onClick={() => void decidi(g, "aggiunta")}
            aria-label={`Aggiungi ${g.titolo} alle ricorrenti`}
            className="btn-secondary flex min-h-11 items-center gap-1 !px-3"
          >
            <Plus className="h-4 w-4" aria-hidden /> {inCorso === g.chiave ? "…" : "Aggiungi"}
          </button>
        </>
      )}
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="card flex flex-col gap-0.5 px-4 py-4">
        <span className="text-[13px] text-muted">In media al mese</span>
        <span className="importo font-figures text-[32px] font-bold text-spesa">{formatCurrency(totaleAnnuo(attive) / 12)}</span>
        <span className="text-[13px] text-muted">
          <span className="importo">{formatCurrency(totaleAnnuo(attive))}</span> in un anno
        </span>
      </div>

      {!modificabili && <p className="card p-4 text-[15px]">Per modificarle manca la migration 048 su Supabase (supabase/048_salute_ricorrenti.sql).</p>}
      {errore && (
        <p role="alert" className="text-[15px] text-spesa">
          {errore}
        </p>
      )}

      {attive.length > 0 && (
        <ListGroup title="Le tue ricorrenti · tocca per modificare">
          {attive.map((r) => (
            <ListRowButton key={r.chiave} onClick={() => setAperta(r.chiave)} title={r.titolo} subtitle={sottotitoloRicorrente(r, oggi)} value={<ImportoRicorrente r={r} />} chevron />
          ))}
        </ListGroup>
      )}

      {probabili.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <ListGroup title="Si ripetono: le aggiungo?">
            <ul className="divide-y divide-[var(--app-hairline)]">{probabili.map((g) => riga(g, true))}</ul>
          </ListGroup>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-[13px] font-medium text-muted uppercase">Cerca un&apos;altra spesa</h2>
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            className="field-input w-full !pl-9"
            type="search"
            enterKeyHint="search"
            value={cerca}
            onChange={(e) => setCerca(e.target.value)}
            placeholder="Es. Conad, benzina, palestra"
            aria-label="Cerca tra i tuoi movimenti"
          />
        </label>
        {q.length >= 2 &&
          (trovate.length ? (
            <ListGroup>
              <ul className="divide-y divide-[var(--app-hairline)]">{trovate.map((g) => riga(g, false))}</ul>
            </ListGroup>
          ) : (
            <p className="px-1 text-[15px] text-muted">Nessun esercente con questo nome che compaia almeno due volte.</p>
          ))}
      </section>

      {nascoste.length > 0 && (
        <ListGroup title="Tolte · tocca per rimetterle">
          {nascoste.map((r) => (
            <ListRowButton key={r.chiave} onClick={() => setAperta(r.chiave)} title={r.titolo} subtitle="Non conta nel totale" value={<ImportoRicorrente r={r} />} chevron />
          ))}
        </ListGroup>
      )}

      {scelta && (
        <RicorrenteSheet
          key={scelta.chiave}
          r={scelta}
          nascosta={nascoste.includes(scelta)}
          modificabile={modificabili}
          altre={tutte.filter((x) => x.chiave !== scelta.chiave)}
          onClose={() => setAperta(null)}
        />
      )}
    </div>
  );
}
