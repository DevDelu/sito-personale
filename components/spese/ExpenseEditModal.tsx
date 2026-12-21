"use client";

import type { Categoria, Movimento } from "@/lib/types";
import type { MovimentoPatch } from "@/hooks/useExpenseMutations";
import { useMovimentoForm } from "@/hooks/useMovimentoForm";
import { MovimentoFormFields } from "./MovimentoFormFields";
import { Sheet } from "@/components/ui/Sheet";

export function ExpenseEditModal({
  movimento,
  categorie,
  pending,
  error,
  onSave,
  onCancel,
  onCategoriaCreata,
  onDelete,
}: {
  movimento: Movimento;
  categorie: Categoria[];
  pending: boolean;
  error: string | null;
  onSave: (patch: MovimentoPatch) => void;
  onCancel: () => void;
  onCategoriaCreata?: (categoria: Categoria) => void;
  // Solo su telefono la lista non ha il cestino per riga: l'eliminazione sta qui.
  onDelete?: () => void;
}) {
  const form = useMovimentoForm(movimento, categorie);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(form.buildPatch());
  }

  return (
    <Sheet onClose={onCancel} area="spese.modifica-movimento" entita={`transazione:${movimento.id}`}>
      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 p-5">
        <h2 className="font-display text-base font-semibold">Modifica movimento</h2>

        <MovimentoFormFields
          form={form}
          categorie={categorie}
          tipo={movimento.tipo}
          onCategoriaCreata={onCategoriaCreata}
        />

        {error && (
          <p className="text-sm text-spesa" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3">
          {onDelete && (
            <button type="button" onClick={onDelete} className="btn-secondary mr-auto min-h-11 text-spesa md:hidden">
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
