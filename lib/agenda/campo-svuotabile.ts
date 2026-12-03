// Luogo e descrizione: "" = cancellato in Radar (da cancellare anche su Google),
// null = mai avuto un valore (nel PATCH il campo non va mandato, così un testo
// aggiunto su Google e non ancora sincronizzato non viene cancellato).
export function campoSvuotabile(testo: string, precedente: string | null | undefined): string | null {
  return testo.trim() || (precedente != null ? "" : null);
}
