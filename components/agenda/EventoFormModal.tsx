"use client";

import { useState } from "react";
import { campoSvuotabile } from "@/lib/agenda/campo-svuotabile";
import type { EventoPatch } from "@/app/(private)/agenda/actions";
import { PALETTE_COLORI_EVENTO } from "@/lib/agenda/colori";
import type { CategoriaEvento, Evento } from "@/lib/agenda/types";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { oggiItaliaISO } from "@/lib/cron/data-italia";

const CATEGORIE: { value: CategoriaEvento; label: string }[] = [
  { value: "ferie", label: "Ferie" },
  { value: "visita", label: "Visita" },
  { value: "scadenza", label: "Scadenza" },
  { value: "personale", label: "Personale" },
  { value: "altro", label: "Altro" },
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventoFormModal({
  evento,
  dataIniziale,
  pending,
  error,
  onSave,
  onCancel,
}: {
  // null = creazione, altrimenti modifica di `evento`.
  evento: Evento | null;
  dataIniziale?: { data: string; titoloIniziale?: string; inizio?: string; fine?: string; tuttoIlGiorno?: boolean };
  pending: boolean;
  error: string | null;
  onSave: (patch: EventoPatch) => void;
  onCancel: () => void;
}) {
  const [titolo, setTitolo] = useState(evento?.titolo ?? dataIniziale?.titoloIniziale ?? "");
  const [descrizione, setDescrizione] = useState(evento?.descrizione ?? "");
  const [luogo, setLuogo] = useState(evento?.luogo ?? "");
  const [categoria, setCategoria] = useState<CategoriaEvento>(evento?.categoria ?? "personale");
  const [colore, setColore] = useState<string | null>(evento?.colore ?? null);
  const [tuttoIlGiorno, setTuttoIlGiorno] = useState(evento?.tutto_il_giorno ?? dataIniziale?.tuttoIlGiorno ?? false);

  const dataDefault = dataIniziale?.data ?? oggiItaliaISO();
  // Un giorno intero si legge dalla data salvata: convertita nell'ora italiana,
  // la fine (23:59 UTC) passerebbe al giorno dopo a ogni salvataggio.
  // Le ore 09:00-10:00 servono se si toglie "tutto il giorno".
  const valoreIniziale = (iso: string, ora: string) =>
    evento?.tutto_il_giorno ? `${iso.slice(0, 10)}T${ora}` : toLocalInputValue(iso);
  const [dataInizio, setDataInizio] = useState(evento ? valoreIniziale(evento.data_inizio, "09:00") : (dataIniziale?.inizio ?? `${dataDefault}T09:00`));
  const [dataFine, setDataFine] = useState(evento ? valoreIniziale(evento.data_fine, "10:00") : (dataIniziale?.fine ?? `${dataDefault}T10:00`));
  const [erroreForm, setErroreForm] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!titolo.trim()) {
      setErroreForm("Il titolo è obbligatorio.");
      return;
    }
    if (!dataInizio || !dataFine) {
      setErroreForm("Data di inizio e fine sono obbligatorie.");
      return;
    }

    const inizio = tuttoIlGiorno ? `${dataInizio.slice(0, 10)}T00:00:00.000Z` : new Date(dataInizio).toISOString();
    const fine = tuttoIlGiorno ? `${dataFine.slice(0, 10)}T23:59:59.999Z` : new Date(dataFine).toISOString();

    if (new Date(fine) < new Date(inizio)) {
      setErroreForm("La data di fine non può precedere quella di inizio.");
      return;
    }

    setErroreForm(null);
    onSave({
      titolo: titolo.trim(),
      descrizione: campoSvuotabile(descrizione, evento?.descrizione),
      luogo: campoSvuotabile(luogo, evento?.luogo),
      data_inizio: inizio,
      data_fine: fine,
      tutto_il_giorno: tuttoIlGiorno,
      categoria,
      colore,
    });
  }

  return (
    <ModalDialog onClose={onCancel}>
      <form data-fb-area="agenda.evento-form" data-fb-entita={evento ? `evento:${evento.id}` : undefined} onSubmit={handleSubmit} className="modal-panel flex w-full max-w-md flex-col gap-4 p-5">
        <h2 className="font-display text-base font-semibold">{evento ? "Modifica evento" : "Nuovo evento"}</h2>

        <Field label="Titolo">
          <input
            autoFocus
            value={titolo}
            onChange={(e) => setTitolo(e.target.value)}
            required
            className="field-input"
          />
        </Field>

        <label className="flex items-center gap-2 text-sm font-medium text-muted max-md:min-h-11">
          <input
            type="checkbox"
            checked={tuttoIlGiorno}
            onChange={(e) => setTuttoIlGiorno(e.target.checked)}
            className="h-4 w-4 max-md:h-5 max-md:w-5 rounded border-border accent-[var(--accent)]"
          />
          Tutto il giorno
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Inizio">
            <input
              type={tuttoIlGiorno ? "date" : "datetime-local"}
              value={tuttoIlGiorno ? dataInizio.slice(0, 10) : dataInizio}
              onChange={(e) => setDataInizio(e.target.value)}
              required
              className="field-input"
            />
          </Field>
          <Field label="Fine">
            <input
              type={tuttoIlGiorno ? "date" : "datetime-local"}
              value={tuttoIlGiorno ? dataFine.slice(0, 10) : dataFine}
              onChange={(e) => setDataFine(e.target.value)}
              required
              className="field-input"
            />
          </Field>
        </div>

        <Field label="Categoria">
          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value as CategoriaEvento)}
            className="field-input"
          >
            {CATEGORIE.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Colore (opzionale)">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setColore(null)}
              aria-label="Usa il colore della categoria"
              title="Colore della categoria"
              className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform max-md:h-11 max-md:w-11 ${
                colore === null ? "border-foreground" : "border-border hover:scale-110"
              }`}
            >
              <span className="h-4 w-4 rounded-full border border-dashed border-muted" />
            </button>
            {PALETTE_COLORI_EVENTO.map((c) => (
              <button
                key={c.valore}
                type="button"
                onClick={() => setColore(c.valore)}
                aria-label={c.nome}
                title={c.nome}
                style={{ backgroundColor: c.valore }}
                className={`h-7 w-7 rounded-full border-2 transition-transform max-md:h-11 max-md:w-11 ${
                  colore === c.valore ? "border-foreground scale-110" : "border-transparent hover:scale-110"
                }`}
              />
            ))}
          </div>
        </Field>

        <Field label="Luogo (opzionale)">
          <input value={luogo} onChange={(e) => setLuogo(e.target.value)} className="field-input" />
        </Field>

        <Field label="Descrizione (opzionale)">
          <textarea value={descrizione} onChange={(e) => setDescrizione(e.target.value)} rows={2} className="field-input" />
        </Field>

        {(erroreForm || error) && (
          <p className="text-sm text-spesa" role="alert">
            {erroreForm ?? error}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="btn-secondary">
            Annulla
          </button>
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "Salvataggio..." : "Salva"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}
