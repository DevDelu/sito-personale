// Risposte della Personal API di Garmin → giorni di `salute_giorni`. Puro, testato.
// Campi dalla documentazione Garmin (dailysummaries v2, dailySleepSummariesByDate,
// steps/daily): ognuno può mancare, e un campo mancante resta null, mai zero.

export type GiornoSalute = {
  data: string;
  passi: number | null;
  passi_obiettivo: number | null;
  sonno_min: number | null;
  sonno_profondo_min: number | null;
  sonno_rem_min: number | null;
  battito_riposo: number | null;
  battito_min: number | null;
  battito_max: number | null;
};

type Json = Record<string, unknown>;
const DATA = /^\d{4}-\d{2}-\d{2}/;

const oggetto = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
function elenco(v: unknown): Json[] {
  const lista = Array.isArray(v) ? v : Array.isArray(oggetto(v).data) ? (oggetto(v).data as unknown[]) : [];
  return lista.map(oggetto);
}
function intero(v: unknown, min: number, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= min && n <= max ? n : null;
}
const minuti = (secondi: unknown) => (typeof secondi === "number" ? intero(secondi / 60, 0, 1440) : null);
const battito = (v: unknown) => intero(v, 20, 250);

export function unisciGiorni(passi: unknown, sonno: unknown, riepiloghi: unknown): GiornoSalute[] {
  const giorni = new Map<string, GiornoSalute>();
  const giorno = (v: unknown): GiornoSalute | null => {
    if (typeof v !== "string" || !DATA.test(v)) return null;
    const data = v.slice(0, 10);
    let g = giorni.get(data);
    if (!g) {
      g = { data, passi: null, passi_obiettivo: null, sonno_min: null, sonno_profondo_min: null, sonno_rem_min: null, battito_riposo: null, battito_min: null, battito_max: null };
      giorni.set(data, g);
    }
    return g;
  };
  for (const r of elenco(riepiloghi)) {
    const g = giorno(r.calendarDate);
    if (!g) continue;
    const cuore = oggetto(r.heartRate);
    g.battito_riposo = battito(cuore.restingValue);
    g.battito_min = battito(cuore.minValue);
    g.battito_max = battito(cuore.maxValue);
  }
  for (const r of elenco(passi)) {
    const g = giorno(r.calendarDate);
    if (!g) continue;
    g.passi = intero(r.totalSteps, 0, 200_000);
    g.passi_obiettivo = intero(r.stepGoal, 1, 200_000);
  }
  for (const r of elenco(sonno)) {
    const g = giorno(r.calendarDate);
    if (!g) continue;
    g.sonno_min = minuti(r.sleepTimeSeconds);
    g.sonno_profondo_min = minuti(r.deepSleepSeconds);
    g.sonno_rem_min = minuti(r.remSleepSeconds);
  }
  return [...giorni.values()]
    .filter((g) => g.passi !== null || g.sonno_min !== null || g.battito_riposo !== null || g.battito_max !== null)
    .sort((a, b) => a.data.localeCompare(b.data));
}

export const oreSonno = (min: number): string => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m`;

export function media(valori: (number | null)[]): number | null {
  const v = valori.filter((x): x is number => x !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
