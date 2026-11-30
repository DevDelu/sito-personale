// La sessione nasce aprendo la pagina, prima di "Inizia": tornando indietro o
// ricaricando se ne creava ogni volta un'altra, vuota. Se ce n'è già una vuota
// e recente per la stessa scheda, si riprende quella.
export const ETA_MASSIMA_RIUSO_MS = 6 * 60 * 60 * 1000;

export type SessioneCandidata = {
  id: string;
  created_at: string;
  durata_min: number | null;
  sensazione: number | null;
  note: string | null;
};

// `conSerie`: le candidate che hanno almeno una serie salvata.
export function sessioneDaRiusare(
  candidate: SessioneCandidata[],
  conSerie: Set<string>,
  adesso = Date.now()
): string | null {
  const adatte = candidate.filter((s) => {
    const eta = adesso - new Date(s.created_at).getTime();
    return (
      eta <= ETA_MASSIMA_RIUSO_MS &&
      s.durata_min === null &&
      s.sensazione === null &&
      !s.note &&
      !conSerie.has(s.id)
    );
  });
  adatte.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return adatte[0]?.id ?? null;
}
