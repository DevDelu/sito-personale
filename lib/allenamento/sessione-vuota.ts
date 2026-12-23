import { isDeepStrictEqual } from "node:util";

// La sessione nasce aprendo la pagina, prima di "Inizia": tornando indietro o
// ricaricando se ne creava ogni volta un'altra, vuota. Se per la stessa scheda
// ce n'è già una vuota di oggi, si riprende quella.
// `sessioni` non ha un'ora di creazione: il limite è il giorno (`data`).
export const COLONNE_CANDIDATA = ["id", "durata_min", "sensazione", "note", "scheda_snapshot"] as const;

export type SessioneCandidata = {
  id: string;
  durata_min: number | null;
  sensazione: number | null;
  note: string | null;
  scheda_snapshot: unknown;
};

// `conSerie`: le candidate che hanno almeno una serie salvata. Lo snapshot deve
// coincidere con la scheda di adesso e non si riscrive: serie ancora in coda sul
// telefono, o un'altra scheda del browser, possono riferirsi a quello vecchio.
export function sessioneDaRiusare(
  candidate: SessioneCandidata[],
  conSerie: Set<string>,
  righe: unknown[]
): string | null {
  const adatta = candidate.find(
    (s) =>
      s.durata_min === null &&
      s.sensazione === null &&
      !s.note &&
      !conSerie.has(s.id) &&
      isDeepStrictEqual(s.scheda_snapshot, righe)
  );
  return adatta?.id ?? null;
}

// Aperta e mai iniziata: non è un allenamento fatto. Senza questo filtro bastava
// aprire la scheda e tornare indietro per leggere "Fatto oggi" (23/12/2026).
export function sessioneFatta(s: { durata_min: number | null; sensazione: number | null; note: string | null; serie: number }): boolean {
  return s.serie > 0 || s.durata_min !== null || s.sensazione !== null || !!s.note?.trim();
}
