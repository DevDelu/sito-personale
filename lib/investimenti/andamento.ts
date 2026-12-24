import { INTERVALLI_RAPIDI, filtraPerIntervallo, type IntervalloRapido } from "./intervalli.ts";

// Conti della card "Andamento" degli investimenti. Puri e testati (andamento.test.ts).

export type Punto = { data: string; totale: number } & Record<string, number | string>;
export type Periodo = { tipo: IntervalloRapido } | { tipo: "date"; dal: string; al: string };

// Acquisti (meno vendite) accumulati fino a quel giorno, al prezzo del giorno: servono a
// distinguere quanto è cresciuto il portafoglio da quanto ci è stato messo dentro.
export const chiaveAcquisti = (chiave: string) => `acq_${chiave}`;

export function nelPeriodo<T extends { data: string }>(punti: T[], p: Periodo): T[] {
  if (p.tipo !== "date") return filtraPerIntervallo(punti, p.tipo);
  return punti.filter((x) => (!p.dal || x.data >= p.dal) && (!p.al || x.data <= p.al));
}

const numero = (v: unknown) => (typeof v === "number" ? v : 0);
export const somma = (p: Punto | undefined, chiavi: string[]) => chiavi.reduce((t, k) => t + numero(p?.[k]), 0);

export type Variazione = { totale: number; acquisti: number; guadagno: number; percento: number | null };

// variazione = acquisti + guadagno, sempre. La percentuale è il guadagno su quello che
// c'era all'inizio più quello che si è aggiunto.
export function variazione(da: Punto | undefined, a: Punto | undefined, chiavi: string[]): Variazione {
  const inizio = somma(da, chiavi);
  const totale = somma(a, chiavi) - inizio;
  const acq = chiavi.map(chiaveAcquisti);
  const acquisti = somma(a, acq) - somma(da, acq);
  const guadagno = totale - acquisti;
  const base = inizio + Math.max(0, acquisti);
  return { totale, acquisti, guadagno, percento: base > 0.005 ? (guadagno / base) * 100 : null };
}

// Prima del primo prezzo noto il portafoglio risulta zero: quei giorni non si disegnano.
export function senzaVuotoIniziale<T extends { totale: number }>(punti: T[]): T[] {
  const i = punti.findIndex((p) => p.totale > 0);
  return i <= 0 ? (i < 0 ? [] : punti) : punti.slice(i);
}

// Quanto è cresciuto ogni gruppo dall'inizio del periodo, in percentuale e senza contare
// gli acquisti: così si confrontano gruppi di grandezza molto diversa.
export function crescita(punti: Punto[], chiave: string): (number | null)[] {
  return punti.map((p) => (typeof p[chiave] === "number" ? variazione(punti[0], p, [chiave]).percento : null));
}

// Tacche "tonde" (1, 2, 2,5, 5 × 10ⁿ) che coprono i valori.
export function tacche(min: number, max: number, quante = 4): number[] {
  if (!(max > min)) {
    const m = Math.abs(max) * 0.05 || 1;
    return tacche(min - m, max + m, quante);
  }
  const grezzo = (max - min) / quante;
  const potenza = 10 ** Math.floor(Math.log10(grezzo));
  const passo = [1, 2, 2.5, 5, 10].map((n) => n * potenza).find((n) => n >= grezzo - 1e-9)!;
  const valori: number[] = [];
  for (let i = Math.floor(min / passo + 1e-9); i <= Math.ceil(max / passo - 1e-9); i++) valori.push(i * passo);
  return valori;
}

// 59.500 → "59,5k" se le tacche lo permettono, altrimenti il numero intero.
export function etichettaAsse(v: number, passo: number): string {
  if (Math.abs(v) >= 1000 && passo >= 100) return `${(v / 1000).toLocaleString("it-IT", { maximumFractionDigits: 1 })}k`;
  return v.toLocaleString("it-IT", { maximumFractionDigits: passo < 1 ? 2 : 0 });
}

// Il tracciato si interrompe dove il gruppo non c'era ancora (o non c'è più).
export function tracciato(valori: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  let d = "";
  let penna = false;
  valori.forEach((v, i) => {
    if (v === null) penna = false;
    else {
      d += `${penna ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      penna = true;
    }
  });
  return d;
}

const GIORNO = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const GIORNO_ANNO = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const MESE = new Intl.DateTimeFormat("it-IT", { month: "short", year: "2-digit", timeZone: "UTC" });
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const dataBreve = (iso: string) => GIORNO.format(d(iso));
export const dataIntera = (iso: string) => GIORNO_ANNO.format(d(iso));
export const dataAsse = (iso: string, giorni: number) => (giorni > 300 ? MESE : GIORNO).format(d(iso));

export function nomePeriodo(p: Periodo): string {
  if (p.tipo === "date") {
    if (p.dal && p.al) return `dal ${dataBreve(p.dal)} al ${dataBreve(p.al)}`;
    return p.dal ? `dal ${dataBreve(p.dal)}` : `fino al ${dataBreve(p.al)}`;
  }
  if (p.tipo === "tutto") return "dall'inizio";
  const nomi: Record<string, string> = { "1s": "nell'ultima settimana", "1m": "nell'ultimo mese", "3m": "negli ultimi 3 mesi", "6m": "negli ultimi 6 mesi", "1a": "nell'ultimo anno" };
  return nomi[p.tipo];
}

export const PERIODI = INTERVALLI_RAPIDI;
