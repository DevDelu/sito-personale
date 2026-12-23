"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePastoMutations, type PastoPatch } from "@/hooks/usePastoMutations";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { mostraToast } from "@/lib/toast/bus";
import type { Alimento, Pasto } from "@/lib/alimentazione/types";
import { PastoEditModal } from "./PastoEditModal";

// Modifica di una voce dalla giornata: stesso foglio di Gestione, con l'eliminazione.
export function ModificaPasto({ pasto, alimenti, onChiudi }: { pasto: Pasto; alimenti: Alimento[]; onChiudi: () => void }) {
  const router = useRouter();
  const { updatePasto, deletePasto, pending, error } = usePastoMutations();
  const [elimina, setElimina] = useState(false);

  async function fai(azione: () => Promise<void>, fatto: string) {
    try {
      await azione();
    } catch {
      setElimina(false);
      return; // il foglio resta aperto e mostra il motivo
    }
    onChiudi();
    router.refresh();
    mostraToast({ testo: fatto });
  }

  if (elimina) {
    return (
      <DeleteConfirmDialog
        titolo={pasto.alimento_nome}
        pending={pending}
        onConfirm={() => void fai(() => deletePasto(pasto.id), "Tolto dal pasto")}
        onCancel={() => setElimina(false)}
        title="Togliere questo alimento?"
        description={<>&ldquo;{pasto.alimento_nome}&rdquo; ({Math.round(pasto.quantita_g)} g) verrà tolto dalla giornata.</>}
      />
    );
  }
  return (
    <PastoEditModal
      pasto={pasto}
      alimenti={alimenti}
      pending={pending}
      error={error}
      onSave={(patch: PastoPatch) => void fai(() => updatePasto(pasto.id, patch), "Pasto aggiornato")}
      onCancel={onChiudi}
      onDelete={() => setElimina(true)}
    />
  );
}
