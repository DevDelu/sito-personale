// Logica pura delle sezioni della home Oggi: diario dell'umore, obiettivi,
// acqua, serie e giornate senza spese. Testata in vita.test.ts.

export const UMORI = [
  { v: 1, etichetta: "Dura", colore: "#ec5a6a" },
  { v: 2, etichetta: "Così così", colore: "#f08a3c" },
  { v: 3, etichetta: "Ok", colore: "#f2c84b" },
  { v: 4, etichetta: "Buona", colore: "#1fa67a" },
  { v: 5, etichetta: "Ottima", colore: "#c2405c" },
] as const;

export type VoceDiario = { data: string; umore: number; nota: string | null };

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function giorni(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
}
function iso(g: number): string {
  return new Date(g * 86_400_000).toISOString().slice(0, 10);
}

// Griglia dell'anno: una riga per mese, una cella per giorno (28-31).
export function grigliaAnno(anno: number, voci: VoceDiario[], oggi: string) {
  const perData = new Map(voci.map((v) => [v.data, v]));
  return MESI.map((nome, m) => {
    const n = new Date(Date.UTC(anno, m + 1, 0)).getUTCDate();
    return {
      nome,
      giorni: Array.from({ length: n }, (_, i) => {
        const data = `${anno}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
        return { data, voce: perData.get(data) ?? null, futuro: data > oggi, oggi: data === oggi };
      }),
    };
  });
}

export function conteggiUmori(voci: VoceDiario[], anno: number): Record<number, number> {
  const out: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const v of voci) if (v.data.startsWith(`${anno}-`) && out[v.umore] !== undefined) out[v.umore]++;
  return out;
}

// Giorni consecutivi con una voce, fino a oggi (o fino a ieri se oggi manca ancora).
export function serie(date: Iterable<string>, oggi: string): number {
  const s = new Set(date);
  let g = giorni(oggi);
  if (!s.has(oggi)) g--;
  let n = 0;
  while (s.has(iso(g))) {
    n++;
    g--;
  }
  return n;
}

// Serie più lunga di sempre.
export function serieMassima(date: Iterable<string>): number {
  const ord = [...new Set(date)].map(giorni).sort((a, b) => a - b);
  let max = 0;
  let cur = 0;
  for (let i = 0; i < ord.length; i++) {
    cur = i > 0 && ord[i] === ord[i - 1] + 1 ? cur + 1 : 1;
    max = Math.max(max, cur);
  }
  return max;
}

// Giornate del mese fino a oggi senza nessuna uscita.
export function giorniSenzaSpese(dateConSpese: Iterable<string>, oggi: string): number {
  const s = new Set(dateConSpese);
  const inizio = giorni(`${oggi.slice(0, 8)}01`);
  let n = 0;
  for (let g = inizio; g <= giorni(oggi); g++) if (!s.has(iso(g))) n++;
  return n;
}

export type Obiettivo = {
  id: string;
  nome: string;
  tipo: "tappe" | "risparmio";
  target: number | null;
  accumulato: number;
  scadenza: string | null;
  completato_il: string | null;
  tappe: { id: string; testo: string; fatta: boolean }[];
};

// Avanzamento 0..1: tappe fatte sul totale, oppure accumulato sul target.
export function progresso(o: Obiettivo): number {
  if (o.completato_il) return 1;
  if (o.tipo === "risparmio") return o.target ? Math.min(1, o.accumulato / o.target) : 0;
  if (!o.tappe.length) return 0;
  return o.tappe.filter((t) => t.fatta).length / o.tappe.length;
}

// Quanto mettere da parte al mese per arrivare al target entro la scadenza.
export function alMese(o: Obiettivo, oggi: string): number | null {
  if (o.tipo !== "risparmio" || !o.target || !o.scadenza || o.scadenza <= oggi) return null;
  const mancante = o.target - o.accumulato;
  if (mancante <= 0) return 0;
  const [a1, m1] = oggi.split("-").map(Number);
  const [a2, m2] = o.scadenza.split("-").map(Number);
  const mesi = Math.max(1, (a2 - a1) * 12 + (m2 - m1));
  return Math.ceil((mancante / mesi) * 100) / 100;
}

export const BICCHIERE_ML = 250;
export const OBIETTIVO_ACQUA_ML = 2000;
