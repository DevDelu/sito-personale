// Chiusura senza merge di una PR: tornano indietro solo i feedback ancora
// collegati a quella PR (o a nessuna). Se una PR più nuova l'ha sostituita,
// il feedback è già collegato a quella e va lasciato dov'è.
export function toccatiDallaChiusura<T extends { pr_number: number | null }>(righe: T[], prChiusa?: number): T[] {
  if (!prChiusa) return righe;
  return righe.filter((r) => r.pr_number === null || r.pr_number === prChiusa);
}
