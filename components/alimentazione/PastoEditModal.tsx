"use client";

import { PATTERN_POSITIVO, scriviDecimale } from "@/lib/numeri/decimale";
import { PiedeFoglio, TestataFoglio } from "@/components/ui/Comandi";
import { useState } from "react";
import { MOMENTI, momentoDi, type Momento } from "@/lib/alimentazione/momenti";
import { oraItalia } from "@/lib/oggi/giornata";
import type { Alimento, Pasto } from "@/lib/alimentazione/types";
import type { PastoPatch } from "@/hooks/usePastoMutations";
import { AlimentoSelector } from "./AlimentoSelector";
import { Sheet } from "@/components/ui/Sheet";

export function PastoEditModal({
  pasto,
  alimenti,
  pending,
  error,
  onSave,
  onCancel,
  onDelete,
}: {
  pasto: Pasto;
  alimenti: Alimento[];
  pending: boolean;
  error: string | null;
  onSave: (patch: PastoPatch) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [data, setData] = useState(pasto.data);
  const iniziale = momentoDi(pasto, (iso) => oraItalia(new Date(iso)));
  const [momento, setMomento] = useState<Momento>(iniziale);
  const [cambia, setCambia] = useState(false);
  const [alimentoId, setAlimentoId] = useState("");
  const [nuovi, setNuovi] = useState<Alimento[]>([]);
  const elenco = nuovi.length ? [...nuovi, ...alimenti] : alimenti;
  const scelto = elenco.find((a) => a.id === alimentoId) ?? null;
  const [quantita, setQuantita] = useState(scriviDecimale(pasto.quantita_g));
  const [note, setNote] = useState(pasto.note ?? "");

  const grammi = Number(quantita.replace(",", "."));
  const valori = (() => {
    if (!Number.isFinite(grammi) || grammi <= 0) return null;
    const f = scelto ? grammi / 100 : grammi / pasto.quantita_g;
    const [k, p, c, g] = scelto
      ? [scelto.kcal_100g, scelto.proteine_100g, scelto.carboidrati_100g, scelto.grassi_100g]
      : [pasto.kcal, pasto.proteine_g, pasto.carboidrati_g, pasto.grassi_g];
    return `${Math.round(k * f)} kcal · P ${Math.round(p * f)} · C ${Math.round(c * f)} · G ${Math.round(g * f)}`;
  })();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      data,
      ...(momento !== iniziale ? { momento } : {}),
      ...(alimentoId ? { alimentoId } : {}),
      quantitaG: grammi,
      note: note.trim() || null,
    });
  }

  return (
    <Sheet onClose={onCancel} className="max-w-md p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="alimentazione.modifica-pasto" entita={`pasto:${pasto.id}`} chiudiSuSfondo={false}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TestataFoglio titolo="Modifica pasto" onIndietro={onCancel} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quale pasto">
          {MOMENTI.map((m) => (
            <button
              key={m.chiave}
              type="button"
              aria-pressed={momento === m.chiave}
              onClick={() => setMomento(m.chiave)}
              className={`min-h-[44px] rounded-full border px-3 text-[15px] font-medium ${momento === m.chiave ? "border-accent bg-accent text-accent-foreground" : "border-border text-muted"}`}
            >
              {m.etichetta}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Alimento</span>
          {cambia ? (
            <AlimentoSelector alimenti={elenco} value={alimentoId} onChange={setAlimentoId} onAlimentoCreato={(a) => setNuovi((n) => [a, ...n])} />
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 break-words text-[17px]">{pasto.alimento_nome}</span>
              <button type="button" onClick={() => setCambia(true)} className="btn-secondary min-h-[44px] shrink-0">
                Cambia
              </button>
            </div>
          )}
          {valori && <span className="text-[13px] tabular-nums text-muted">{cambia && !scelto ? `Ora: ${pasto.alimento_nome}, ${valori}` : valori}</span>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Data</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className="field-input" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Quantità (g)</span>
            <input
              type="text" inputMode="decimal" autoComplete="off" required pattern={PATTERN_POSITIVO} title="Solo numeri, per esempio 80 o 12,5"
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

        <PiedeFoglio>
          {onDelete && (
            <button type="button" onClick={onDelete} className="btn-secondary mr-auto text-spesa">
              Elimina
            </button>
          )}
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "Salvataggio..." : "Salva"}
          </button>
        </PiedeFoglio>
      </form>
    </Sheet>
  );
}
