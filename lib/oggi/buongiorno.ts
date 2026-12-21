// Notifica del mattino (idea da OpenJarvis, "digest del mattino"): all'agenda
// di oggi aggiunge quanto resta al giorno del budget e le bollette in scadenza
// o non trovate. Va nello stesso cron dell'agenda (nessun cron nuovo, Budget
// Vercel). Puro, testato in buongiorno.test.ts.

export type PezziBuongiorno = {
  agenda: { title: string; body: string } | null;
  perGiorno: number | null;
  budgetSuperato: boolean;
  inScadenza: string[];
  nonTrovati: number;
};

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

function elenco(nomi: string[]): string {
  if (nomi.length <= 2) return nomi.join(" e ");
  return `${nomi.slice(0, 2).join(", ")} e altri ${nomi.length - 2}`;
}

export function componiBuongiorno(p: PezziBuongiorno): { title: string; body: string } | null {
  const frasi: string[] = [];
  if (p.agenda) frasi.push(p.agenda.body);
  if (p.budgetSuperato) frasi.push("Budget del mese superato.");
  else if (p.perGiorno !== null) frasi.push(`Budget: ${euro.format(p.perGiorno)} al giorno.`);
  if (p.inScadenza.length) frasi.push(`In scadenza: ${elenco(p.inScadenza)}.`);
  if (p.nonTrovati > 0) frasi.push(p.nonTrovati === 1 ? "Un pagamento atteso non è ancora tra i movimenti." : `${p.nonTrovati} pagamenti attesi non sono ancora tra i movimenti.`);
  if (!frasi.length) return null;
  return { title: "Buongiorno", body: frasi.join(" ") };
}
