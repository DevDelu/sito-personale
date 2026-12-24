"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import type { EventoPatch } from "@/app/(private)/agenda/actions";
import { fineCompresa } from "@/lib/agenda/giorni-interi";
import { Riquadro } from "./Riquadro";

export type Punto = { x: number; y: number };
// Date locali "YYYY-MM-DDTHH:MM"; con tuttoIlGiorno la fine è l'ultimo giorno compreso.
export type BozzaEvento = { inizio: string; fine: string; tuttoIlGiorno: boolean; punto: Punto | null; titolo?: string };

const piuUnOra = (locale: string) => {
  const d = new Date(new Date(locale).getTime() + 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// Creazione in un attimo: titolo, orario, Invio. Il resto sta in "Altre opzioni".
export function NuovoEventoRapido({
  bozza,
  pending,
  error,
  onSalva,
  onAltreOpzioni,
  onChiudi,
}: {
  bozza: BozzaEvento;
  pending: boolean;
  error: string | null;
  onSalva: (patch: EventoPatch) => Promise<void>;
  onAltreOpzioni: (bozza: BozzaEvento) => void;
  onChiudi: () => void;
}) {
  const [titolo, setTitolo] = useState(bozza.titolo ?? "");
  const [tuttoIlGiorno, setTuttoIlGiorno] = useState(bozza.tuttoIlGiorno);
  const [inizio, setInizio] = useState(bozza.inizio);
  const [fine, setFine] = useState(bozza.fine);
  const [errore, setErrore] = useState<string | null>(null);

  function cambiaInizio(v: string) {
    setInizio(v);
    // La fine segue l'inizio, così non resta mai prima.
    if (v && (tuttoIlGiorno ? fine.slice(0, 10) < v.slice(0, 10) : new Date(fine) <= new Date(v))) setFine(tuttoIlGiorno ? v : piuUnOra(v));
  }

  function salva(e: React.FormEvent) {
    e.preventDefault();
    if (!titolo.trim()) return setErrore("Scrivi un titolo.");
    if (!inizio || !fine) return setErrore("Controlla le date.");
    const da = tuttoIlGiorno ? `${inizio.slice(0, 10)}T00:00:00.000Z` : new Date(inizio).toISOString();
    const a = tuttoIlGiorno ? fineCompresa(fine.slice(0, 10)) : new Date(fine).toISOString();
    if (a < da) return setErrore("La fine è prima dell'inizio.");
    setErrore(null);
    // Un errore del salvataggio arriva da `error`: il riquadro resta aperto.
    void onSalva({
      titolo: titolo.trim(),
      descrizione: null,
      luogo: null,
      data_inizio: da,
      data_fine: a,
      tutto_il_giorno: tuttoIlGiorno,
      categoria: "personale",
      colore: null,
    }).catch(() => {});
  }

  const tipo = tuttoIlGiorno ? "date" : "datetime-local";
  const valore = (v: string) => (tuttoIlGiorno ? v.slice(0, 10) : v);
  const completa = (v: string, ora: string) => (tuttoIlGiorno && v ? `${v}T${ora}` : v);

  return (
    <Riquadro punto={bozza.punto} area="agenda.nuovo-rapido" etichetta="Nuovo evento" onChiudi={onChiudi}>
      <form onSubmit={salva} className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onChiudi} aria-label="Indietro" className="foglio-indietro">
            <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
          </button>
          <input
            autoFocus
            value={titolo}
            onChange={(e) => setTitolo(e.target.value)}
            aria-label="Titolo"
            placeholder="Aggiungi un titolo"
            className="min-h-11 min-w-0 flex-1 border-b-2 border-[var(--app-hairline)] bg-transparent text-[19px] focus:border-accent"
            // Il fuoco si vede dalla riga bordeaux sotto il titolo.
            style={{ outline: "none" }}
          />
        </div>
        <label className="flex min-h-9 items-center gap-2 text-sm text-muted max-md:min-h-11">
          <input type="checkbox" checked={tuttoIlGiorno} onChange={(e) => setTuttoIlGiorno(e.target.checked)} className="h-4 w-4 accent-[var(--accent)] max-md:h-5 max-md:w-5" />
          Tutto il giorno
        </label>
        <div className="grid grid-cols-1 gap-2">
          <label className="flex items-center gap-3 text-sm text-muted">
            <span className="w-11">Inizio</span>
            <input type={tipo} required value={valore(inizio)} onChange={(e) => cambiaInizio(completa(e.target.value, "09:00"))} className="field-input min-w-0 flex-1" />
          </label>
          <label className="flex items-center gap-3 text-sm text-muted">
            <span className="w-11">Fine</span>
            <input type={tipo} required value={valore(fine)} onChange={(e) => setFine(completa(e.target.value, "10:00"))} className="field-input min-w-0 flex-1" />
          </label>
        </div>
        {(errore || error) && (
          <p className="text-sm text-spesa" role="alert">
            {errore ?? error}
          </p>
        )}
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={() => onAltreOpzioni({ inizio, fine, tuttoIlGiorno, punto: null, titolo })} className="btn-secondary mr-auto">
            Altre opzioni
          </button>
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "Salvo..." : "Salva"}
          </button>
        </div>
      </form>
    </Riquadro>
  );
}
