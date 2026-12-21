import type { RawTransaction } from "@/lib/parsers/raw-crypto";

// Regole scritte da Lorenzo dall'app (tabella regole_categorie). Più semplici
// di quelle nel codice: "il testo contiene ..." con tipo e fonte facoltativi.
// Si applicano prima delle regole del codice, nell'ordine scelto.
export type RegolaUtente = {
  id: string;
  ordine: number;
  contiene: string;
  tipo: "spesa" | "entrata" | "tutti";
  fonte: RawTransaction["fonte"] | null;
  azione: "categoria" | "escludi";
  categoria: string | null; // nome della categoria
  titolo: string | null;
  attiva: boolean;
};

const normalizza = (t: string) => t.toLocaleLowerCase("it-IT").replace(/\s+/g, " ").trim();

export function testoContiene(testo: string, termine: string): boolean {
  const t = normalizza(termine);
  return t.length > 0 && normalizza(testo).includes(t);
}

export function regolaCorrisponde(r: RegolaUtente, raw: Pick<RawTransaction, "tipo" | "fonte" | "descrizioneGrezza" | "dettagliGrezzi">): boolean {
  if (!r.attiva) return false;
  if (r.tipo !== "tutti" && r.tipo !== raw.tipo) return false;
  if (r.fonte && r.fonte !== raw.fonte) return false;
  return testoContiene(`${raw.descrizioneGrezza} ${raw.dettagliGrezzi}`, r.contiene);
}

export function primaRegola(regole: RegolaUtente[], raw: RawTransaction): RegolaUtente | null {
  const ordinate = [...regole].sort((a, b) => a.ordine - b.ordine);
  return ordinate.find((r) => regolaCorrisponde(r, raw)) ?? null;
}

// Titolo di una riga presa da una regola senza titolo fisso: la descrizione
// della banca, ripulita e accorciata.
export function titoloDaDescrizione(raw: RawTransaction): string {
  const t = raw.descrizioneGrezza.replace(/\s+/g, " ").trim();
  return t.length > 80 ? t.slice(0, 77) + "…" : t || "Movimento";
}
