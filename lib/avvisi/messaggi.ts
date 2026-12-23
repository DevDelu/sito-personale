import type { Evento } from "@/lib/agenda/types";
import type { Messaggio } from "./tipi";

// Testi e regole degli avvisi (tranne i compleanni). Puro, testato in messaggi.test.ts.

const FUSO = "Europe/Rome";
const giornoRoma = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const oraRoma = (d: Date) => new Intl.DateTimeFormat("it-IT", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });

export function messaggioEvento(e: Pick<Evento, "titolo" | "luogo" | "data_inizio">, adesso: Date): Messaggio | null {
  const inizio = new Date(e.data_inizio);
  const minuti = Math.round((inizio.getTime() - adesso.getTime()) / 60_000);
  if (minuti <= 0) return null;
  const quando =
    minuti === 1 ? "Tra un minuto"
    : minuti <= 90 ? (minuti >= 56 && minuti <= 64 ? "Tra un'ora" : `Tra ${minuti} minuti`)
    : giornoRoma(inizio) === giornoRoma(adesso) ? "Più tardi"
    : "Domani";
  return { title: `${quando}: ${e.titolo}`, body: `Alle ${oraRoma(inizio)}${e.luogo?.trim() ? `, ${e.luogo.trim()}` : ""}.` };
}

// Alle 23: due dati sulla giornata e l'invito a scrivere. Un dato mancante resta fuori.
export function messaggioDiario(g: { eventi: number | null; uscite: number | null; kcal: number | null }): Messaggio {
  const pezzi: string[] = [];
  if (g.eventi) pezzi.push(g.eventi === 1 ? "un impegno" : `${g.eventi} impegni`);
  if (g.uscite !== null) pezzi.push(g.uscite > 0 ? `${euro.format(g.uscite)} spesi` : "zero spese registrate");
  if (g.kcal) pezzi.push(`${Math.round(g.kcal)} kcal`);
  const riassunto = pezzi.length ? `Oggi: ${pezzi.join(", ")}. ` : "";
  return { title: "🌙 Com'è andata la giornata?", body: `${riassunto}Tocca e scrivi due righe nel diario.` };
}

// Pesata del mese: il primo, poi il 3 e il 7 se manca ancora.
export function giornoPesata(oggi: string): boolean {
  return ["01", "03", "07"].includes(oggi.slice(8, 10));
}

export type Movimento = { id: string; nome: string; percentuale: number };
const percento = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1).replace(".", ",")}%`;

export function movimentiForti(tutti: Movimento[], soglia: number): Movimento[] {
  return tutti
    .filter((m) => Number.isFinite(m.percentuale) && Math.abs(m.percentuale) >= soglia)
    .sort((a, b) => Math.abs(b.percentuale) - Math.abs(a.percentuale));
}

export function messaggioPrezzi(forti: Movimento[]): Messaggio | null {
  if (!forti.length) return null;
  if (forti.length === 1) {
    return { title: `${forti[0].nome} ${percento(forti[0].percentuale)} oggi`, body: "Movimento più forte del solito. Tocca per il grafico." };
  }
  return {
    title: `${forti.length} movimenti forti oggi`,
    body: `${forti.slice(0, 4).map((m) => `${m.nome} ${percento(m.percentuale)}`).join(", ")}${forti.length > 4 ? " e altri" : ""}.`,
  };
}

// All'apertura di Wall Street: quanto si muove quello che ha in portafoglio.
export function messaggioApertura(tutti: Movimento[], totale: { importo: number; percentuale: number | null } | null): Messaggio {
  const title = "🔔 Wall Street è aperta";
  const mossi = [...tutti].filter((m) => Number.isFinite(m.percentuale)).sort((a, b) => Math.abs(b.percentuale) - Math.abs(a.percentuale));
  if (!mossi.length || !totale) return { title, body: "I prezzi di oggi dei tuoi titoli non sono ancora arrivati." };
  const insieme = totale.percentuale === null ? "" : `Portafoglio ${percento(totale.percentuale)}. `;
  return { title, body: `${insieme}${mossi.slice(0, 3).map((m) => `${m.nome} ${percento(m.percentuale)}`).join(", ")}.` };
}

// Spese insolite: confronto con lo storico dello stesso negozio. Serve uno
// storico di almeno 3 spese, il doppio della mediana e 15 € di scarto, così un
// caffè da 3 € invece di 1,20 € non disturba.
export type SpesaNota = { titolo: string | null; importo: number; data: string };
export type Insolita = { titolo: string; importo: number; solito: number };

export function speseInsolite(nuove: SpesaNota[], storico: SpesaNota[], normalizza: (t: string) => string, dal: string): Insolita[] {
  const perNegozio = new Map<string, number[]>();
  for (const s of storico) {
    const k = s.titolo ? normalizza(s.titolo) : "";
    if (k) perNegozio.set(k, [...(perNegozio.get(k) ?? []), s.importo]);
  }
  const trovate: Insolita[] = [];
  for (const n of nuove) {
    // Importare vecchi estratti non deve far partire avvisi su mesi passati.
    if (!n.titolo || n.data < dal) continue;
    const prima = [...(perNegozio.get(normalizza(n.titolo)) ?? [])].sort((a, b) => a - b);
    if (prima.length < 3) continue;
    const meta = Math.floor(prima.length / 2);
    const solito = prima.length % 2 ? prima[meta] : (prima[meta - 1] + prima[meta]) / 2;
    if (n.importo >= solito * 2 && n.importo - solito >= 15) trovate.push({ titolo: n.titolo.trim(), importo: n.importo, solito });
  }
  return trovate.sort((a, b) => b.importo - b.solito - (a.importo - a.solito));
}

export function messaggioInsolite(lista: Insolita[]): Messaggio | null {
  if (!lista.length) return null;
  const [p] = lista;
  if (lista.length === 1) return { title: "Una spesa da guardare", body: `${p.titolo}: ${euro.format(p.importo)}, di solito ${euro.format(p.solito)}.` };
  return { title: `${lista.length} spese da guardare`, body: `La più alta: ${p.titolo}, ${euro.format(p.importo)} invece di ${euro.format(p.solito)}.` };
}
