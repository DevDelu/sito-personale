// Serie completate ma non ancora salvate (rete assente in palestra). Vivono in
// localStorage finché il server non conferma: sopravvivono anche a un
// ricaricamento deciso da iOS. L'`id` nasce sul telefono ed è la chiave della
// riga in `sessioni_log`: reinviare la stessa serie non crea doppioni.
export type SerieInSospeso = {
  id: string;
  scheda_esercizio_id: string;
  serie_effettive?: number | null;
  rip_effettive?: number | null;
  peso_effettivo?: number | null;
  tempo_effettivo_sec?: number | null;
};

type Magazzino = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const chiave = (sessioneId: string) => `radar:serie-in-sospeso:${sessioneId}`;

export function creaCodaSerie(sessioneId: string, magazzino: () => Magazzino | null) {
  // Si rilegge sempre dal disco (un'altra scheda, o la pagina di prima con una
  // richiesta ancora aperta, può aver scritto). La copia in memoria vale se
  // localStorage è pieno o negato: la coda dura finché la pagina resta aperta.
  let memoria: SerieInSospeso[] = [];
  let scritturaFallita = false;

  function leggi(): SerieInSospeso[] {
    const disco = magazzinoSicuro();
    if (!disco || scritturaFallita) return memoria;
    try {
      const dati: unknown = JSON.parse(disco.getItem(chiave(sessioneId)) ?? "[]");
      memoria = Array.isArray(dati)
        ? dati.filter((s): s is SerieInSospeso => typeof s?.id === "string" && typeof s?.scheda_esercizio_id === "string")
        : [];
    } catch {
      // illeggibile: resta l'ultima copia buona
    }
    return memoria;
  }

  function magazzinoSicuro(): Magazzino | null {
    try {
      return magazzino();
    } catch {
      return null;
    }
  }

  function scrivi(voci: SerieInSospeso[]) {
    memoria = voci;
    const disco = magazzinoSicuro();
    if (!disco) return;
    try {
      if (voci.length) disco.setItem(chiave(sessioneId), JSON.stringify(voci));
      else disco.removeItem(chiave(sessioneId));
      scritturaFallita = false;
    } catch {
      scritturaFallita = true;
    }
  }

  return {
    leggi,
    aggiungi: (serie: SerieInSospeso) => scrivi([...leggi().filter((s) => s.id !== serie.id), serie]),
    togli: (id: string) => scrivi(leggi().filter((s) => s.id !== id)),
  };
}
