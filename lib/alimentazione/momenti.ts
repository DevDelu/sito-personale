// I cinque momenti della giornata come li vede e li sceglie Lorenzo. Nel database
// spuntino e merenda sono entrambi tipo_pasto 'spuntino', distinti da `momento`.
import type { TipoPasto } from "./types";

export type Momento = "colazione" | "spuntino-mattina" | "pranzo" | "spuntino-pomeriggio" | "cena";

export const MOMENTI: { chiave: Momento; etichetta: string; emoji: string; colore: string }[] = [
  { chiave: "colazione", etichetta: "Colazione", emoji: "☕", colore: "#f2b33d" },
  { chiave: "spuntino-mattina", etichetta: "Spuntino", emoji: "🍎", colore: "#45c99a" },
  { chiave: "pranzo", etichetta: "Pranzo", emoji: "🍝", colore: "#d4546d" },
  { chiave: "spuntino-pomeriggio", etichetta: "Merenda", emoji: "🍌", colore: "#ff9a52" },
  { chiave: "cena", etichetta: "Cena", emoji: "🍽️", colore: "#c27aa0" },
];

export const etichettaMomento = (m: Momento) => MOMENTI.find((x) => x.chiave === m)!.etichetta;

// Accetta anche i nomi detti a voce e il vecchio "spuntino" senza momento.
export function leggiMomento(v: unknown): Momento | null {
  if (v === "spuntino") return "spuntino-mattina";
  if (v === "merenda") return "spuntino-pomeriggio";
  return MOMENTI.find((m) => m.chiave === v)?.chiave ?? null;
}

export function colonneMomento(m: Momento): { tipo_pasto: TipoPasto; momento: Momento | null } {
  return m === "spuntino-mattina" || m === "spuntino-pomeriggio" ? { tipo_pasto: "spuntino", momento: m } : { tipo_pasto: m, momento: null };
}

// Pasti di prima della scelta: spuntino e merenda si distinguono ancora dall'ora
// italiana di registrazione.
export function momentoDi(
  p: { tipo_pasto: string; momento?: string | null; created_at: string },
  oraItaliaDi: (iso: string) => number
): Momento {
  if (p.tipo_pasto !== "spuntino") return p.tipo_pasto as Momento;
  if (p.momento) return p.momento as Momento;
  return oraItaliaDi(p.created_at) < 14 ? "spuntino-mattina" : "spuntino-pomeriggio";
}
