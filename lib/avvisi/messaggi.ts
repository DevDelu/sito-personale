import type { Evento } from "@/lib/agenda/types";
import type { Messaggio } from "./tipi";

// Testi e regole degli avvisi (tranne i compleanni). Puro, testato in messaggi.test.ts.

const FUSO = "Europe/Rome";
const giornoRoma = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const oraRoma = (d: Date) => new Intl.DateTimeFormat("it-IT", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
const euroTondi = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" });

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

// Soglia di budget raggiunta: 100 vince su 80, null se siamo sotto.
export function sogliaBudget(budget: number, speso: number): 80 | 100 | null {
  if (!(budget > 0)) return null;
  if (speso >= budget) return 100;
  return speso >= budget * 0.8 ? 80 : null;
}

export function messaggioBudget(soglia: 80 | 100, residuo: number, giorniRimasti: number): Messaggio {
  if (soglia === 100) {
    return { title: "Budget del mese finito", body: residuo < 0 ? `Sei sopra di ${euroTondi.format(-residuo)}.` : "Da qui a fine mese ogni spesa è in più." };
  }
  return {
    title: "Hai usato l'80% del budget",
    body: `Restano ${euroTondi.format(residuo)} per ${giorniRimasti === 1 ? "l'ultimo giorno" : `${giorniRimasti} giorni`}.`,
  };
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

// Consiglio della settimana: candidati in ordine di utilità, ognuno con una
// chiave che impedisce di ripeterlo. Solo dai suoi numeri, niente consigli
// su cosa comprare o vendere.
export type Consiglio = Messaggio & { chiave: string; url: string };
export type DatiConsiglio = {
  oggi: string;
  ricorrenti: { titolo: string; importoTipico: number; costoAnnuo: number; importoAumentato: boolean; ultimaData: string }[];
  // Uscite per categoria: dal 1 del mese a oggi, e media negli stessi giorni dei 3 mesi prima.
  categorie: { nome: string; mese: number; media: number }[];
};

export function consigli(d: DatiConsiglio): Consiglio[] {
  const lista: Consiglio[] = [];
  for (const r of d.ricorrenti.filter((x) => x.importoAumentato)) {
    lista.push({
      chiave: `consiglio:aumento:${r.titolo.toLowerCase()}:${r.ultimaData}`,
      title: `${r.titolo} è aumentato`,
      body: `Ora costa ${euro.format(r.importoTipico)}, cioè ${euroTondi.format(r.costoAnnuo)} all'anno. Ti serve ancora?`,
      url: "/spese/attesi",
    });
  }
  const sopra = d.categorie
    .filter((c) => c.media > 0 && c.mese - c.media >= 30 && c.mese >= c.media * 1.3)
    .sort((a, b) => b.mese - b.media - (a.mese - a.media));
  for (const c of sopra) {
    lista.push({
      chiave: `consiglio:categoria:${c.nome.toLowerCase()}:${d.oggi.slice(0, 7)}`,
      title: `${c.nome}: ${euroTondi.format(c.mese - c.media)} più del solito`,
      body: `Questo mese sei a ${euroTondi.format(c.mese)}. Negli ultimi tre mesi, a questo punto, eri a ${euroTondi.format(c.media)}.`,
      url: "/spese",
    });
  }
  const annuo = d.ricorrenti.reduce((t, r) => t + r.costoAnnuo, 0);
  if (d.ricorrenti.length >= 3) {
    lista.push({
      chiave: `consiglio:ricorrenti:${d.oggi.slice(0, 4)}-${Math.ceil(Number(d.oggi.slice(5, 7)) / 3)}`,
      title: `${d.ricorrenti.length} spese fisse, ${euroTondi.format(annuo)} all'anno`,
      body: "Dai un'occhiata: ce n'è una che non usi più?",
      url: "/spese/attesi",
    });
  }
  return lista;
}
