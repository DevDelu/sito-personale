"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";

// Il server può aver già salvato prima che la risposta si perdesse: meglio far
// controllare che invitare a ripetere (si creerebbe un doppione).
const ERRORE_CONNESSIONE = "Connessione persa. Controlla se è stato salvato prima di riprovare.";

type Stato = { error?: string } | undefined;

// `useActionState` per i moduli di inserimento, senza due modi di perdere quello
// che si è scritto da telefono:
// - con `<form action>` React 19 svuota i campi non controllati dopo l'azione,
//   anche quando torna un errore: l'invio passa da `onSubmit`;
// - senza rete l'azione lancia e compariva la pagina di errore al posto del modulo.
// `action` resta sul form per un invio fatto prima che la pagina sia pronta.
export function useModulo<S extends Stato>(
  azione: (precedente: S, dati: FormData) => Promise<S>,
  alSubmit?: () => void
) {
  const [state, formAction, pending] = useActionState<S, FormData>(
    async (precedente, dati) => {
      try {
        return await azione(precedente as S, dati);
      } catch (e) {
        unstable_rethrow(e);
        return { error: ERRORE_CONNESSIONE } as S;
      }
    },
    undefined as Awaited<S>
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    alSubmit?.();
    const dati = new FormData(e.currentTarget);
    startTransition(() => formAction(dati));
  }

  return { state, pending, formProps: { action: formAction, onSubmit } };
}
