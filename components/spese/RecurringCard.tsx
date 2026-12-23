"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { Repeat } from "lucide-react";
import s from "@/components/oggi/giornata.module.css";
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

// In Spese: il totale e le voci, tutto in una card. Aggiungere e modificare sta in
// /spese/ricorrenti, a un tocco da qui.
const PRIME = 5;

export function RecurringCard({ ricorrenti, probabili, oggi }: { ricorrenti: Ricorrente[]; probabili: number; oggi: string }) {
  const [tutte, setTutte] = useState(false);
  const visibili = tutte ? ricorrenti : ricorrenti.slice(0, PRIME);
  return (
    <section className={`${s.card} ${s.entra}`} style={{ "--c": "var(--lp-red)", animationDelay: "180ms" } as CSSProperties}>
      <div className={s.cardTesta} style={{ marginBottom: 6 }}>
        <span className={s.icona}>
          <Repeat size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className={s.cardTitolo}>Ricorrenti</h2>
          <p className={s.cardSotto}>
            {ricorrenti.length ? (
              <>
                {ricorrenti.length} · circa <span className="importo">{formatCurrency(totaleAnnuo(ricorrenti) / 12)}</span> al mese
              </>
            ) : (
              "Scegli tu quali tenere d'occhio."
            )}
          </p>
        </div>
        <Link prefetch={false} href="/spese/ricorrenti" className={s.cardAzione} style={{ color: "var(--lp-red)" }}>
          Modifica
        </Link>
      </div>
      {visibili.length > 0 && (
        <ul className={s.movimenti}>
          {visibili.map((r) => (
            <li key={r.chiave}>
              <Link prefetch={false} href={`/spese/ricorrenti?apri=${encodeURIComponent(r.chiave)}`} className={s.movimento} style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                <span className="min-w-0">
                  <span className={`${s.movimentoTitolo} block`}>{r.titolo}</span>
                  <span className={s.sotto}>{sottotitoloRicorrente(r, oggi)}</span>
                </span>
                <span className={s.movimentoImporto}>
                  <ImportoRicorrente r={r} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {ricorrenti.length > PRIME && (
        <button type="button" className="mt-1 min-h-[44px] text-[15px] font-semibold" style={{ color: "var(--lp-red)" }} aria-expanded={tutte} onClick={() => setTutte((t) => !t)}>
          {tutte ? "Mostra meno" : `Mostra tutte (${ricorrenti.length})`}
        </button>
      )}
      {probabili > 0 && (
        <Link prefetch={false} href="/spese/ricorrenti" className={`${s.sotto} flex min-h-[44px] items-center`}>
          {probabili === 1 ? "Un'altra spesa si ripete" : `Altre ${probabili} spese si ripetono`}: decidi se contarle.
        </Link>
      )}
    </section>
  );
}
