// Notifica del mattino (idea da OpenJarvis, "digest del mattino"): all'agenda
// di oggi aggiunge le bollette in scadenza o non trovate. Va nello stesso cron
// dell'agenda. Puro, testato in buongiorno.test.ts.

export type PezziBuongiorno = {
  agenda: { title: string; body: string } | null;
  inScadenza: string[];
  nonTrovati: number;
};

function elenco(nomi: string[]): string {
  if (nomi.length <= 2) return nomi.join(" e ");
  return `${nomi.slice(0, 2).join(", ")} e altri ${nomi.length - 2}`;
}

export function componiBuongiorno(p: PezziBuongiorno): { title: string; body: string } | null {
  const frasi: string[] = [];
  if (p.agenda) frasi.push(p.agenda.body);
  if (p.inScadenza.length) frasi.push(`In scadenza: ${elenco(p.inScadenza)}.`);
  if (p.nonTrovati > 0) frasi.push(p.nonTrovati === 1 ? "Un pagamento atteso non è ancora tra i movimenti." : `${p.nonTrovati} pagamenti attesi non sono ancora tra i movimenti.`);
  if (!frasi.length) return null;
  return { title: "Buongiorno", body: frasi.join(" ") };
}
