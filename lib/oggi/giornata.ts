// Logica pura della home "Oggi" in stile life planner: momento del giorno,
// blocchi della giornata (eventi + impegni fissi), cosa c'è adesso,
// riepiloghi di spese e portafoglio. Niente I/O: tutto testabile in
// lib/oggi/giornata.test.ts. Le ore sono decimali nel fuso Europe/Rome
// (18.75 = 18:45).

export type Momento = "alba" | "giorno" | "tramonto" | "notte";

// Segue il sole vero, non un orario fisso: a dicembre alle 17:30 è già notte, a giugno
// è ancora pieno giorno. `altezza` in gradi (altezzaSole), `ora` decimale in Italia.
export function momentoDelGiorno(altezza: number, ora: number): Momento {
  if (altezza < -6) return "notte";
  if (altezza < 6) return ora < 12 ? "alba" : "tramonto";
  return "giorno";
}

export function saluto(ora: number): string {
  if (ora < 5 || ora >= 23) return "Buonanotte";
  return ora < 17 ? "Buongiorno" : "Buonasera";
}

const FMT_ORA = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Ora decimale in Italia di un istante.
export function oraItalia(d: Date): number {
  const parti = FMT_ORA.formatToParts(d);
  const h = Number(parti.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parti.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

export function hm(ora: number): string {
  const tot = Math.round(ora * 60);
  const h = Math.floor(tot / 60) % 24;
  const m = tot % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function durata(ore: number): string {
  const tot = Math.max(0, Math.round(ore * 60));
  const h = Math.floor(tot / 60);
  const m = tot % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export type Blocco = {
  id: string;
  titolo: string;
  inizio: number;
  fine: number;
  tipo: "evento" | "impegno";
  colore: string;
  href: string;
};

type EventoMinimo = {
  id: string;
  titolo: string;
  data_inizio: string;
  data_fine: string;
  tutto_il_giorno: boolean;
};

type ImpegnoMinimo = { id: string; titolo: string; orario: string | null };

// Colori dei blocchi a rotazione, come nel prototipo: vivaci su sfondo chiaro e scuro.
export const PALETTE_BLOCCHI = ["#c2405c", "#1fa67a", "#f08a3c", "#8a8a93", "#e0708a", "#f2b33d", "#5c5c66"];

// Durata presunta di un impegno fisso, che ha solo l'orario di inizio.
export const DURATA_IMPEGNO_ORE = 1.5;

function oraDaOrario(orario: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(orario);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h + min / 60;
}

// Blocchi con orario di oggi: gli eventi tutto il giorno restano fuori
// (non occupano ore), quelli iniziati ieri partono da mezzanotte, quelli
// che finiscono domani si fermano a mezzanotte. Un impegno fisso con lo
// stesso titolo di un evento già in agenda alla stessa ora non si duplica.
export function blocchiDelGiorno(
  eventi: EventoMinimo[],
  impegni: ImpegnoMinimo[],
  oggi: string,
  giornoDi: (iso: string) => string
): Blocco[] {
  const blocchi: Blocco[] = [];
  for (const e of eventi) {
    if (e.tutto_il_giorno) continue;
    const gInizio = giornoDi(e.data_inizio);
    const gFine = giornoDi(e.data_fine);
    if (gInizio > oggi || gFine < oggi) continue;
    const inizio = gInizio < oggi ? 0 : oraItalia(new Date(e.data_inizio));
    const fine = gFine > oggi ? 24 : oraItalia(new Date(e.data_fine));
    // Un promemoria salvato con inizio e fine uguali c'è lo stesso: occupa mezz'ora.
    const durataNulla = Date.parse(e.data_fine) <= Date.parse(e.data_inizio);
    if (fine <= inizio && !durataNulla) continue;
    blocchi.push({ id: `e-${e.id}`, titolo: e.titolo, inizio, fine: durataNulla ? Math.min(24, inizio + 0.5) : fine, tipo: "evento", colore: "", href: "/agenda" });
  }
  for (const i of impegni) {
    const inizio = i.orario ? oraDaOrario(i.orario) : null;
    if (inizio === null) continue;
    const doppio = blocchi.some(
      (b) => b.titolo.trim().toLowerCase() === i.titolo.trim().toLowerCase() && Math.abs(b.inizio - inizio) < 0.5
    );
    if (doppio) continue;
    blocchi.push({
      id: `i-${i.id}`,
      titolo: i.titolo,
      inizio,
      fine: Math.min(24, inizio + DURATA_IMPEGNO_ORE),
      tipo: "impegno",
      colore: "",
      href: "/allenamenti",
    });
  }
  blocchi.sort((a, b) => a.inizio - b.inizio || a.fine - b.fine);
  return blocchi.map((b, n) => ({ ...b, colore: PALETTE_BLOCCHI[n % PALETTE_BLOCCHI.length] }));
}

// Eventi di tutto il giorno di oggi (compleanni compresi): non occupano ore, si elencano a parte.
export function eventiInteri(eventi: EventoMinimo[], oggi: string): string[] {
  return eventi
    .filter((e) => e.tutto_il_giorno && e.data_inizio.slice(0, 10) <= oggi && e.data_fine.slice(0, 10) >= oggi)
    .map((e) => e.titolo);
}

export type Adesso =
  | { tipo: "in-corso"; blocco: Blocco; rimasto: number }
  | { tipo: "prossimo"; blocco: Blocco; manca: number }
  | { tipo: "libero" };

export function adesso(blocchi: Blocco[], ora: number): Adesso {
  const inCorso = blocchi.find((b) => ora >= b.inizio && ora < b.fine);
  if (inCorso) return { tipo: "in-corso", blocco: inCorso, rimasto: inCorso.fine - ora };
  const prossimo = blocchi.find((b) => b.inizio > ora);
  if (prossimo) return { tipo: "prossimo", blocco: prossimo, manca: prossimo.inizio - ora };
  return { tipo: "libero" };
}

// Impegni che si accavallano: ognuno nella prima corsia libera, così sulla linea
// delle ore non si coprono. `minimo` = durata più corta disegnata (in ore).
export function corsie(blocchi: Blocco[], minimo = 0.7): { corsia: Map<string, number>; totale: number } {
  const libereDa: number[] = [];
  const corsia = new Map<string, number>();
  for (const b of [...blocchi].sort((x, y) => x.inizio - y.inizio || y.fine - x.fine)) {
    let c = libereDa.findIndex((f) => f <= b.inizio);
    if (c < 0) c = libereDa.length;
    libereDa[c] = Math.max(b.fine, b.inizio + minimo);
    corsia.set(b.id, c);
  }
  return { corsia, totale: Math.max(1, libereDa.length) };
}

export type ImpegnoProssimo = { id: string; giorno: string; titolo: string; ora: string | null; colore: string };

// Cosa arriva nei prossimi giorni (da domani), in ordine: eventi e impegni fissi.
// Un evento su più giorni conta solo quando comincia. `giorno` è già da mostrare.
export function prossimiGiorni(
  eventi: EventoMinimo[],
  impegni: (ImpegnoMinimo & { giorno_settimana: number })[],
  oggi: string,
  giornoDi: (iso: string) => string,
  massimo = 4,
  giorni = 7
): ImpegnoProssimo[] {
  const trovati: (Omit<ImpegnoProssimo, "colore"> & { ordine: number })[] = [];
  for (let n = 1; n < giorni; n++) {
    const d = new Date(`${oggi}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    const data = d.toISOString().slice(0, 10);
    const giorno =
      n === 1 ? "Domani" : new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(d).replace(/^./, (l) => l.toUpperCase());
    const delGiorno: typeof trovati = [];
    for (const e of eventi) {
      const inizia = e.tutto_il_giorno ? e.data_inizio.slice(0, 10) : giornoDi(e.data_inizio);
      if (inizia !== data) continue;
      const h = e.tutto_il_giorno ? null : oraItalia(new Date(e.data_inizio));
      delGiorno.push({ id: `e-${e.id}`, giorno, titolo: e.titolo, ora: h === null ? null : hm(h), ordine: h ?? -1 });
    }
    for (const i of impegni) {
      const h = i.orario ? oraDaOrario(i.orario) : null;
      if (h === null || i.giorno_settimana !== (d.getUTCDay() + 6) % 7) continue;
      if (delGiorno.some((x) => x.titolo.toLowerCase() === i.titolo.toLowerCase() && Math.abs(x.ordine - h) < 0.5)) continue;
      delGiorno.push({ id: `i-${i.id}-${data}`, giorno, titolo: i.titolo, ora: hm(h), ordine: h });
    }
    trovati.push(...delGiorno.sort((a, b) => a.ordine - b.ordine));
    if (trovati.length >= massimo) break;
  }
  return trovati.slice(0, massimo).map((x, n) => ({ id: x.id, giorno: x.giorno, titolo: x.titolo, ora: x.ora, colore: PALETTE_BLOCCHI[n % PALETTE_BLOCCHI.length] }));
}

export type PosizioneMinima = {
  ticker: string;
  nome: string;
  tipo: string;
  valore: number | null;
  costo: number;
  plus: number | null;
};

export type GruppoAllocazione = { chiave: string; etichetta: string; valore: number; quota: number };

const ETICHETTA_GRUPPO: Record<string, string> = {
  etf: "ETF",
  etc: "ETC",
  stock: "Azioni",
  crypto: "Crypto",
  indice: "Indici",
};

export function riepilogoPortafoglio(posizioni: PosizioneMinima[]) {
  const conValore = posizioni.filter((p) => p.valore !== null && p.valore > 0);
  const valore = conValore.reduce((s, p) => s + (p.valore ?? 0), 0);
  const costo = conValore.filter((p) => p.plus !== null).reduce((s, p) => s + p.costo, 0);
  const plus = conValore.reduce((s, p) => s + (p.plus ?? 0), 0);
  const plusPct = costo > 0 ? (plus / costo) * 100 : null;
  const principale = [...conValore].sort((a, b) => (b.valore ?? 0) - (a.valore ?? 0))[0] ?? null;
  const gruppi = new Map<string, number>();
  for (const p of conValore) gruppi.set(p.tipo, (gruppi.get(p.tipo) ?? 0) + (p.valore ?? 0));
  const allocazione: GruppoAllocazione[] = [...gruppi.entries()]
    .map(([chiave, v]) => ({ chiave, etichetta: ETICHETTA_GRUPPO[chiave] ?? chiave, valore: v, quota: valore > 0 ? v / valore : 0 }))
    .sort((a, b) => b.valore - a.valore);
  return {
    valore,
    plus,
    plusPct,
    principale: principale
      ? { ticker: principale.ticker, nome: principale.nome, quota: valore > 0 ? (principale.valore ?? 0) / valore : 0 }
      : null,
    allocazione,
  };
}

// Variazione percentuale tra due valori; null se il confronto non ha senso.
export function variazione(attuale: number, precedente: number): number | null {
  if (!(precedente > 0)) return null;
  return ((attuale - precedente) / precedente) * 100;
}

// Stesso giorno del mese precedente (31 marzo → 28/29 febbraio).
export function stessoGiornoMesePrima(iso: string): { inizio: string; fine: string } {
  const [a, m, g] = iso.split("-").map(Number);
  const anno = m === 1 ? a - 1 : a;
  const mese = m === 1 ? 12 : m - 1;
  const ultimo = new Date(Date.UTC(anno, mese, 0)).getUTCDate();
  const giorno = Math.min(g, ultimo);
  const mm = String(mese).padStart(2, "0");
  return { inizio: `${anno}-${mm}-01`, fine: `${anno}-${mm}-${String(giorno).padStart(2, "0")}` };
}

// Serie del portafoglio ridotta a max `punti` campioni, per uno sparkline leggero.
export function campiona<T>(serie: T[], punti: number): T[] {
  if (serie.length <= punti) return serie;
  const out: T[] = [];
  const passo = (serie.length - 1) / (punti - 1);
  for (let i = 0; i < punti; i++) out.push(serie[Math.round(i * passo)]);
  return out;
}
