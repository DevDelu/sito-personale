"use client";

import { useState } from "react";
import {
  aggiornaGiriBlocco,
  aggiornaSchedaEsercizio,
  aggiungiSchedaEsercizio,
  eliminaBlocco,
  eliminaSchedaEsercizio,
  rinominaBlocco,
  riordinaSchedaEsercizi,
  verificaRigaEliminabile,
  type NuovoSchedaEsercizioInput,
  type SchedaEsercizioPatch,
} from "@/app/(private)/allenamenti/actions";

export function useSchedaMutations() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run<T>(fn: () => Promise<{ error?: string } & T>) {
    setPending(true);
    setError(null);
    let res;
    try {
      res = await fn();
    } catch (e) {
      // Azione rifiutata o rete assente: senza questo `pending` restava true
      // e i pulsanti restavano disattivati fino al ricaricamento.
      setError("Operazione non riuscita. Riprova.");
      throw e;
    } finally {
      setPending(false);
    }
    if (res?.error) {
      setError(res.error);
      throw new Error(res.error);
    }
    return res;
  }

  return {
    aggiornaEsercizio: (id: string, patch: SchedaEsercizioPatch) => run(() => aggiornaSchedaEsercizio(id, patch)),
    verificaEliminabile: (id: string) => run(() => verificaRigaEliminabile(id)),
    eliminaEsercizio: (id: string) => run(() => eliminaSchedaEsercizio(id)),
    aggiungiEsercizio: (input: NuovoSchedaEsercizioInput) => run(() => aggiungiSchedaEsercizio(input)),
    aggiornaGiri: (schedaId: string, nome: string, patch: { giri: number; pausa_giro_sec: number }) =>
      run(() => aggiornaGiriBlocco(schedaId, nome, patch)),
    riordina: (idsInOrdine: string[]) => run(() => riordinaSchedaEsercizi(idsInOrdine)),
    rinominaBlocco: (schedaId: string, vecchioNome: string, nuovoNome: string) =>
      run(() => rinominaBlocco(schedaId, vecchioNome, nuovoNome)),
    eliminaBlocco: (schedaId: string, nome: string) => run(() => eliminaBlocco(schedaId, nome)),
    pending,
    error,
    // Aprendo o chiudendo un dialogo non deve restare l'errore di prima.
    azzeraErrore: () => setError(null),
  };
}
