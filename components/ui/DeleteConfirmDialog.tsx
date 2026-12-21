"use client";

import { useState } from "react";
import { Sheet } from "./Sheet";

export function DeleteConfirmDialog({
  titolo,
  count,
  pending,
  onConfirm,
  onCancel,
  title,
  description,
  error,
}: {
  titolo: string;
  // Se >1, mostra il testo per l'eliminazione in blocco invece del singolo movimento.
  count?: number;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  // Override per contesti diversi da "movimento" (es. Carte): il default è
  // pensato per Spese/Investimenti, dove questo dialog è nato.
  title?: string;
  description?: React.ReactNode;
  // Messaggio d'errore dell'ultima eliminazione fallita (facoltativo).
  error?: string | null;
}) {
  const isBulk = typeof count === "number" && count > 1;
  // Gli hook tengono l'ultimo errore: si mostra solo dopo un tentativo da questo dialogo.
  const [tentato, setTentato] = useState(false);

  return (
    <Sheet onClose={onCancel} className="max-w-sm p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" area="comune.conferma-eliminazione">
      <h2 className="font-display text-base font-semibold">
        {title ?? (isBulk ? `Eliminare ${count} movimenti?` : "Eliminare questo movimento?")}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {description ??
          (isBulk ? (
            `Le ${count} righe selezionate verranno rimosse definitivamente. L'operazione non è reversibile.`
          ) : (
            <>&ldquo;{titolo}&rdquo; verrà rimosso definitivamente. L&apos;operazione non è reversibile.</>
          ))}
      </p>
      {tentato && !pending && error && (
        <p className="mt-3 text-sm text-spesa" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Annulla
        </button>
        <button
          type="button"
          onClick={() => {
            setTentato(true);
            onConfirm();
          }}
          disabled={pending}
          className="btn-danger"
        >
          {pending ? "Eliminazione..." : "Elimina"}
        </button>
      </div>
    </Sheet>
  );
}
