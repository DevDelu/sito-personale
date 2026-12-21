"use client";

import { useState } from "react";
import { eseguiMutazione } from "@/hooks/eseguiMutazione";
import {
  aggiornaEvento,
  aggiornaPromemoriaNote,
  creaEvento,
  eliminaEvento,
  salvaNotaGiorno,
  type EventoPatch,
} from "@/app/(private)/agenda/actions";
import { mostraToast } from "@/lib/toast/bus";

export function useAgendaMutations() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function crea(patch: EventoPatch) {
    await eseguiMutazione(() => creaEvento(patch), setPending, setError);
  }

  async function aggiorna(id: string, patch: Partial<EventoPatch>) {
    await eseguiMutazione(() => aggiornaEvento(id, patch), setPending, setError);
  }

  async function elimina(id: string) {
    await eseguiMutazione(
      async () => {
        const res = await eliminaEvento(id);
        if (res?.avviso) mostraToast({ testo: res.avviso, durataMs: 8000 });
        return res;
      },
      setPending,
      setError,
    );
  }

  async function salvaNota(data: string, contenuto: string) {
    await eseguiMutazione(() => salvaNotaGiorno(data, contenuto), setPending, setError);
  }

  async function impostaPromemoriaNote(attivo: boolean) {
    await eseguiMutazione(() => aggiornaPromemoriaNote(attivo), setPending, setError);
  }

  return { crea, aggiorna, elimina, salvaNota, impostaPromemoriaNote, pending, error };
}
