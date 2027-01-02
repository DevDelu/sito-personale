// Logica pura delle sezioni della home Oggi: diario dell'umore,
// acqua, serie e giornate senza spese. Testata in vita.test.ts.

export const UMORI = [
  { v: 1, etichetta: "Dura", colore: "#ec5a6a" },
  { v: 2, etichetta: "Così così", colore: "#f08a3c" },
  { v: 3, etichetta: "Ok", colore: "#f2c84b" },
  { v: 4, etichetta: "Buona", colore: "#1fa67a" },
  { v: 5, etichetta: "Ottima", colore: "#7f8df0" },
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

export const BICCHIERE_ML = 250;
export const OBIETTIVO_ACQUA_ML = 2000;

// Dose di mantenimento, tutti i giorni (anche senza allenamento).
export const DOSE_CREATINA_G = 5;

// Giorni con la dose intera fra quelli indicati.
export function giorniConCreatina(date: string[], voci: { data: string; grammi: number }[]): number {
  const presi = new Set(voci.filter((v) => v.grammi >= DOSE_CREATINA_G).map((v) => v.data));
  return date.filter((d) => presi.has(d)).length;
}
