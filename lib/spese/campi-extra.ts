// Nominativo e dettaglio si modificano solo per alcune categorie, ma l'import li
// salva anche per le altre: se il campo non è a schermo non va toccato.
export function campiExtra(
  mostra: { nominativo: boolean; dettaglio: boolean },
  valori: { nominativo: string; dettaglio: string }
): { nominativo?: string | null; dettaglio?: string | null } {
  return {
    ...(mostra.nominativo && { nominativo: valori.nominativo || null }),
    ...(mostra.dettaglio && { dettaglio: valori.dettaglio || null }),
  };
}
