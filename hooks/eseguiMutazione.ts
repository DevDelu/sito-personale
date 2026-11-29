import { unstable_rethrow } from "next/navigation";

export const ERRORE_RETE = "Connessione persa. Controlla se è stato salvato prima di riprovare.";

// Esegue una Server Action da un hook. Se la rete cade l'azione lancia invece
// di restituire `{ error }`: senza try/finally `pending` restava true e i
// pulsanti dei fogli restavano bloccati su "Salvataggio...", senza messaggio.
export async function eseguiMutazione(
  azione: () => Promise<{ error?: string } | undefined | void>,
  setPending: (v: boolean) => void,
  setError: (v: string | null) => void
) {
  setPending(true);
  setError(null);
  let res;
  try {
    res = await azione();
  } catch (e) {
    unstable_rethrow(e);
    setError(ERRORE_RETE);
    throw e;
  } finally {
    setPending(false);
  }
  if (res?.error) {
    setError(res.error);
    throw new Error(res.error);
  }
}
