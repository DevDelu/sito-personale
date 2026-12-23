// Modalità discreta nella chat dell'assistente: si sfocano solo gli importi in
// euro dentro i messaggi, non il messaggio intero (prima la chat diventava
// illeggibile mentre ci parlavi). Ogni pezzo con `importo: true` va reso con
// la classe `.importo` (vedi app/globals.css).

export type PezzoTesto = { testo: string; importo: boolean };

// "€ 12,50", "€12", "-€ 3.200,00", "12,50 €", "1.200 euro", "30 eur", "15€".
const IMPORTO =
  /-?€\s?\d[\d.,]*\d|-?€\s?\d|-?\d[\d.,]*\s?(?:€|euro\b|eur\b)/gi;

export function spezzaImporti(testo: string): PezzoTesto[] {
  const pezzi: PezzoTesto[] = [];
  let ultimo = 0;
  for (const trovato of testo.matchAll(IMPORTO)) {
    const inizio = trovato.index ?? 0;
    if (inizio > ultimo) pezzi.push({ testo: testo.slice(ultimo, inizio), importo: false });
    pezzi.push({ testo: trovato[0], importo: true });
    ultimo = inizio + trovato[0].length;
  }
  if (ultimo < testo.length) pezzi.push({ testo: testo.slice(ultimo), importo: false });
  return pezzi;
}
