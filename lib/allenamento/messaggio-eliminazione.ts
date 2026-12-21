// `sessioni_log` punta alle righe della scheda senza "on delete" (migration
// 016): finché non c'è una rimozione che conservi lo storico, il database
// rifiuta. Meglio dirlo in parole normali.
export function messaggioEliminazione(errore: { code?: string; message: string }): string {
  if (errore.code !== "23503") return errore.message;
  return "Non si può ancora eliminare: ci sono serie registrate nello storico. Una scheda intera si può archiviare.";
}
