// La conferma ricontrolla i doppioni: se la risposta di un'importazione si è
// persa (o sono entrate solo le spese), riprovare non deve raddoppiare tutto.
// Si salta solo una riga che in anteprima NON era un doppione e ora lo è: quelle
// segnate come doppione e selezionate a mano restano una scelta di Lorenzo.
export function saltaGiaImportate<T>(
  richieste: readonly (T & { duplicato?: boolean })[],
  oraDuplicate: readonly boolean[]
) {
  const daInserire = richieste.filter((r, i) => !(r.duplicato === false && oraDuplicate[i]));
  return { daInserire, saltate: richieste.length - daInserire.length };
}
