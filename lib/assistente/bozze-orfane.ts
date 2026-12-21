// Su Telegram una bozza esiste per Lorenzo solo se arriva il messaggio con i
// bottoni. Se il turno si interrompe prima, resterebbe in attesa senza che lui
// la veda: ripetendo la richiesta e scrivendo "conferma" il movimento si
// salverebbe due volte.
//
// `bozze` si riempie mentre il turno gira; `lavoro` chiama `mostrata(id)` dopo
// ogni invio riuscito dei bottoni. Quelle non segnate vengono annullate, anche
// quando `lavoro` lancia (l'errore originale resta quello propagato).
export async function conBozzeVisibili(
  bozze: { id: string }[],
  annulla: (ids: string[]) => Promise<void>,
  lavoro: (mostrata: (id: string) => void) => Promise<void>
): Promise<void> {
  const mostrate = new Set<string>();
  try {
    await lavoro((id) => void mostrate.add(id));
  } finally {
    const orfane = bozze.filter((b) => !mostrate.has(b.id)).map((b) => b.id);
    if (orfane.length) {
      await annulla(orfane).catch((e) => console.error("[assistente] bozze non annullate", e));
    }
  }
}
