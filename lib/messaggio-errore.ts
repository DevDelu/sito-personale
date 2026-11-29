export const ERRORE_RETE = "Connessione persa. Controlla se è stato salvato prima di riprovare.";

// Senza rete `fetch` lancia un TypeError con un testo del browser in inglese
// ("Load failed" su iPhone, "Failed to fetch" su Chrome): qui diventa il
// messaggio in italiano. Gli errori delle API restano come arrivano.
export function messaggioErrore(e: unknown): string {
  return e instanceof TypeError ? ERRORE_RETE : (e as Error).message;
}
