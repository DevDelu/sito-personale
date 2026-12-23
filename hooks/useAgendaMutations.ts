"use client";

import { useState } from "react";
import { eseguiMutazione } from "@/hooks/eseguiMutazione";
import {
  aggiornaEvento,
  aggiornaPromemoriaNote,
  creaEvento,
  eliminaEvento,
  type AgendaActionResult,
  type EventoPatch,
} from "@/app/(private)/agenda/actions";
import { mostraToast } from "@/lib/toast/bus";

function conAvviso(res: AgendaActionResult): AgendaActionResult {
  if (res?.avviso) mostraToast({ testo: res.avviso, durataMs: 5000 });
  return res;
}

export function useAgendaMutations() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function crea(patch: EventoPatch) {
    await eseguiMutazione(async () => conAvviso(await creaEvento(patch)), setPending, setError);
  }

  async function aggiorna(id: string, patch: Partial<EventoPatch>) {
    await eseguiMutazione(async () => conAvviso(await aggiornaEvento(id, patch)), setPending, setError);
  }

  async function elimina(id: string) {
    await eseguiMutazione(
      async () => conAvviso(await eliminaEvento(id)),
      setPending,
      setError,
    );
  }

  async function impostaPromemoriaNote(attivo: boolean) {
    await eseguiMutazione(() => aggiornaPromemoriaNote(attivo), setPending, setError);
  }

  return { crea, aggiorna, elimina, impostaPromemoriaNote, pending, error };
}
