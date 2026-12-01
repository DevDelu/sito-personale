"use client";

import { useState } from "react";
import type { Pasto, TipoPasto } from "@/lib/alimentazione/types";
import type { PastoPatch } from "@/hooks/usePastoMutations";
import { Sheet } from "@/components/ui/Sheet";

const TIPI: { value: TipoPasto; label: string }[] = [
  { value: "colazione", label: "Colazione" },
  { value: "pranzo", label: "Pranzo" },
  { value: "cena", label: "Cena" },
  { value: "spuntino", label: "Spuntino" },
];

export function PastoEditModal({
  pasto,
  pending,
  error,
  onSave,
  onCancel,
  onDelete,
}: {
  pasto: Pasto;
  pending: boolean;
  error: string | null;
  onSave: (patch: PastoPatch) => void;
  onCancel: () => void;
  // Solo su telefono la lista non ha il cestino per riga: l'eliminazione sta qui.
  onDelete?: () => void;
}) {
  const [data, setData] = useState(pasto.data);
  const [tipoPasto, setTipoPasto] = useState<TipoPasto>(pasto.tipo_pasto);
  const [quantita, setQuantita] = useState(String(pasto.quantita_g));
  const [note, setNote] = useState(pasto.note ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      data,
      tipoPasto,
      quantitaG: Number(quantita.replace(",", ".")),
      note: note.trim() || null,
    });
  }

  return (
    <Sheet onClose={onCancel} className="max-w-md p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="alimentazione.modifica-pasto" entita={`pasto:${pasto.id}`} chiudiSuSfondo={false}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <h2 className="font-display text-base font-semibold">Modifica pasto</h2>
        <p className="text-sm text-muted">
          {pasto.alimento_nome} (P {Math.round(pasto.proteine_g)} · C {Math.round(pasto.carboidrati_g)} · G {Math.round(pasto.grassi_g)}) — la quantità aggiorna kcal/macro in proporzione allo snapshot originale.
        </p>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Tipo pasto</span>
          <select
            value={tipoPasto}
            onChange={(e) => setTipoPasto(e.target.value as TipoPasto)}
            className="field-input"
          >
            {TIPI.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Data</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className="field-input" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Quantità (g)</span>
            <input
              type="number" inputMode="decimal"
              min="0.01"
              step="any"
              value={quantita}
              onChange={(e) => setQuantita(e.target.value)}
              className="field-input"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Note</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="field-input" />
        </label>

        {error && (
          <p className="text-sm text-spesa" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3">
          {onDelete && (
            <button type="button" onClick={onDelete} className="btn-secondary mr-auto text-spesa md:hidden">
              Elimina
            </button>
          )}
          <button type="button" onClick={onCancel} className="btn-secondary">
            Annulla
          </button>
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "Salvataggio..." : "Salva"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
