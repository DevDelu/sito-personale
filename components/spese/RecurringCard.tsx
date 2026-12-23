import Link from "next/link";
import { ListGroup, ListRowLink } from "@/components/ui/ListGroup";
import { formatCurrency } from "@/lib/spese-utils";
import { totaleAnnuo, type Cadenza, type Ricorrente } from "@/lib/spese/ricorrenti";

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

export function sottotitoloRicorrente(r: Ricorrente, oggi: string): string {
  if (r.abituale) return `In media al mese · ${r.occorrenze} volte`;
  const quando = r.prossimaData < oggi ? `attesa dal ${formatDataRicorrente(r.prossimaData)}` : `prossima ${formatDataRicorrente(r.prossimaData)}`;
  return `${ETICHETTA_CADENZA[r.cadenza]} · ${quando}${r.importoAumentato ? " · aumentata" : ""}`;
}

export function ImportoRicorrente({ r }: { r: Ricorrente }) {
  return (
    <span className={`importo${r.importoAumentato ? " text-spesa" : ""}`}>
      {r.importoAumentato ? "▲ " : r.variabile || r.abituale ? "~ " : ""}
      {formatCurrency(r.importoTipico)}
    </span>
  );
}

// Riassunto in Spese: il totale e le prime voci. Tutto il resto (vederle tutte,
// aggiungerne, modificarle) sta in /spese/ricorrenti, a un tocco da qui.
const PRIME = 4;

export function RecurringCard({ ricorrenti, probabili, oggi }: { ricorrenti: Ricorrente[]; probabili: number; oggi: string }) {
  return (
    <section className="flex flex-col gap-3">
      <Link prefetch={false} href="/spese/ricorrenti" className="card flex flex-col gap-0.5 px-4 py-4">
        <span className="flex items-baseline justify-between gap-3">
          <h2 className="text-[22px] font-semibold md:text-lg">Ricorrenti</h2>
          <span className="text-[15px] font-semibold text-accent">Vedi e modifica</span>
        </span>
        <span className="text-[13px] text-muted">
          {ricorrenti.length ? `${ricorrenti.length} ${ricorrenti.length === 1 ? "attiva" : "attive"}, in media al mese` : "Nessuna ancora: scegli tu quali tenere d'occhio"}
        </span>
        {ricorrenti.length > 0 && (
          <span className="importo font-figures text-[32px] font-bold text-spesa md:text-2xl">{formatCurrency(totaleAnnuo(ricorrenti) / 12)}</span>
        )}
        {probabili > 0 && (
          <span className="text-[13px] text-muted">
            {probabili === 1 ? "Un'altra spesa si ripete" : `Altre ${probabili} spese si ripetono`}: decidi se contarle.
          </span>
        )}
      </Link>
      {ricorrenti.length > 0 && (
        <ListGroup>
          {ricorrenti.slice(0, PRIME).map((r) => (
            <ListRowLink
              key={r.chiave}
              prefetch={false}
              href={`/spese/ricorrenti?apri=${encodeURIComponent(r.chiave)}`}
              title={r.titolo}
              subtitle={sottotitoloRicorrente(r, oggi)}
              value={<ImportoRicorrente r={r} />}
              chevron
            />
          ))}
        </ListGroup>
      )}
    </section>
  );
}
