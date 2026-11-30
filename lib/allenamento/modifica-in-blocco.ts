// Un campo spuntato ma lasciato vuoto sovrascriveva con "niente" quel dato su
// tutte le sessioni selezionate, senza modo di tornare indietro.
export function campoVuotoNellaModifica(
  attivi: { durata_min: boolean; sensazione: boolean; note: boolean },
  valori: { durataMin: string; sensazione: number | null; note: string }
): string | null {
  if (attivi.durata_min && !valori.durataMin.trim()) return "Scrivi la durata, oppure togli la spunta da Durata.";
  if (attivi.sensazione && valori.sensazione === null) return "Scegli la sensazione, oppure togli la spunta.";
  if (attivi.note && !valori.note.trim()) return "Scrivi le note, oppure togli la spunta da Note.";
  return null;
}
