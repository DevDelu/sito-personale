import type { Messaggio } from "./tipi";

// Compleanni: lettura delle righe scritte a mano, conto dei giorni e testo
// degli avvisi. Puro, testato in compleanni.test.ts.

export type Compleanno = { id: string; nome: string; giorno: number; mese: number; anno: number | null };
export type NuovoCompleanno = Omit<Compleanno, "id">;

export const MESI = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
] as const;

// 2024 è bisestile: il 29 febbraio è valido anche senza anno.
export function dataValida(giorno: number, mese: number, anno: number | null): boolean {
  if (!Number.isInteger(giorno) || !Number.isInteger(mese) || mese < 1 || mese > 12 || giorno < 1) return false;
  return giorno <= new Date(Date.UTC(anno ?? 2024, mese, 0)).getUTCDate();
}

function numeroMese(testo: string): number | null {
  if (/^\d{1,2}$/.test(testo)) return Number(testo);
  const t = testo.toLowerCase();
  if (t.length < 3) return null;
  const i = MESI.findIndex((m) => m.startsWith(t));
  return i < 0 ? null : i + 1;
}

const RIGA = /^(.+?)[\s,;:–-]+(\d{1,2})(?:\s*[/.-]\s*|\s+)(\d{1,2}|[a-zà]{3,})(?:(?:\s*[/.-]\s*|\s+)(\d{4}))?\.?$/i;

// "Giulia 8 gennaio", "Marco Rossi 21/02/1998", "Zia Carla, 3 giu 1968".
export function leggiRiga(riga: string, oggi: string): { ok: true; valore: NuovoCompleanno } | { ok: false; errore: string } {
  const m = RIGA.exec(riga.trim());
  if (!m) return { ok: false, errore: "Scrivi nome e data, per esempio: Giulia 8 gennaio" };
  const nome = m[1].trim();
  const giorno = Number(m[2]);
  const mese = numeroMese(m[3]);
  const anno = m[4] ? Number(m[4]) : null;
  if (nome.length > 80) return { ok: false, errore: "Nome troppo lungo" };
  if (mese === null || !dataValida(giorno, mese, anno)) return { ok: false, errore: "Questa data non esiste" };
  if (anno !== null && (anno < 1900 || anno > Number(oggi.slice(0, 4)))) return { ok: false, errore: "Controlla l'anno" };
  return { ok: true, valore: { nome, giorno, mese, anno } };
}

export function leggiRighe(testo: string, oggi: string) {
  return testo
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((riga) => ({ riga, esito: leggiRiga(riga, oggi) }));
}

const giorni = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

// Il 29 febbraio, negli anni non bisestili, si festeggia il 28.
function dataNellAnno(c: NuovoCompleanno, anno: number): string {
  const ultimo = new Date(Date.UTC(anno, c.mese, 0)).getUTCDate();
  return `${anno}-${String(c.mese).padStart(2, "0")}-${String(Math.min(c.giorno, ultimo)).padStart(2, "0")}`;
}

export function prossimo(c: NuovoCompleanno, oggi: string): { data: string; mancano: number; compie: number | null } {
  const anno = Number(oggi.slice(0, 4));
  let data = dataNellAnno(c, anno);
  if (data < oggi) data = dataNellAnno(c, anno + 1);
  return { data, mancano: giorni(data) - giorni(oggi), compie: c.anno ? Number(data.slice(0, 4)) - c.anno : null };
}

export function ordinaPerVicinanza<T extends NuovoCompleanno>(lista: T[], oggi: string) {
  return lista
    .map((c) => ({ ...c, ...prossimo(c, oggi) }))
    .sort((a, b) => a.mancano - b.mancano || a.nome.localeCompare(b.nome, "it"));
}

function elenco(nomi: string[]): string {
  return nomi.length < 2 ? nomi.join("") : `${nomi.slice(0, -1).join(", ")} e ${nomi[nomi.length - 1]}`;
}

// Un mese prima per iniziare a pensarci, due settimane prima per il regalo, il
// giorno stesso per gli auguri.
export type Anticipo = "mese" | "due-settimane" | "oggi";

// Stesso giorno del mese prima; se non esiste (31, 30, 29) l'ultimo del mese.
function meseprima(data: string): string {
  const [a, m, g] = data.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 2, Math.min(g, ultimo))).toISOString().slice(0, 10);
}

const giornoMese = (data: string) => `${Number(data.slice(8))} ${MESI[Number(data.slice(5, 7)) - 1]}`;

export function messaggioCompleanni(lista: NuovoCompleanno[], oggi: string, quando: Anticipo): Messaggio | null {
  const chi = ordinaPerVicinanza(lista, oggi).filter((c) => (quando === "mese" ? meseprima(c.data) === oggi : c.mancano === (quando === "oggi" ? 0 : 14)));
  if (!chi.length) return null;
  const nomi = elenco(chi.map((c) => c.nome));
  if (quando === "oggi") {
    if (chi.length > 1) return { title: `🎂 Oggi ${chi.length} compleanni`, body: `${nomi}. Manda gli auguri!` };
    const [c] = chi;
    const anni = c.compie ? `Compie ${c.compie} ${c.compie === 1 ? "anno" : "anni"}. ` : "";
    return { title: `🎂 Oggi è il compleanno di ${c.nome}`, body: `${anni}Manda gli auguri!` };
  }
  const quandoE = giornoMese(chi[0].data);
  return quando === "mese"
    ? { title: `🎂 Tra un mese: ${nomi}`, body: `Il compleanno è il ${quandoE}. Inizia a pensare al regalo.` }
    : { title: `🎁 Regalo per ${nomi}`, body: `Mancano due settimane, è il ${quandoE}. È il momento di prenderlo.` };
}
