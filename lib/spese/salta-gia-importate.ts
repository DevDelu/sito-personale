// La conferma ricontrolla i doppioni: se la risposta di un'importazione si è
// persa (o sono entrate solo le spese), riprovare non deve raddoppiare tutto.
// Si contano le occorrenze: per ogni chiave si saltano tante righe quante ne
// sono comparse nel database dopo l'anteprima, non una di più. Così restano
// valide le righe gemelle e i doppioni scelti a mano.
export type RigaDaConfrontare = {
  // Quante righe con la stessa chiave c'erano nel database in anteprima.
  presenti?: number;
};

export function saltaGiaImportate<T>(
  richieste: readonly (T & RigaDaConfrontare)[],
  oggi: readonly { chiave: string; presenti: number }[]
) {
  const saltatePerChiave = new Map<string, number>();
  const daInserire = richieste.filter((riga, i) => {
    // Senza il conteggio dell'anteprima non si può sapere cosa è nuovo: si inserisce.
    if (typeof riga.presenti !== "number") return true;
    const { chiave, presenti } = oggi[i];
    const gia = saltatePerChiave.get(chiave) ?? 0;
    if (gia >= presenti - riga.presenti) return true;
    saltatePerChiave.set(chiave, gia + 1);
    return false;
  });
  return { daInserire, saltate: richieste.length - daInserire.length };
}
