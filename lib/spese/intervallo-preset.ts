import { meseScorso } from "./mese-scorso.ts";

/**
 * Intervallo dei pulsanti della panoramica Spese ("7 giorni", "Mese", "Scorso").
 * `oggi` (YYYY-MM-DD) va calcolato in Europe/Rome: in UTC, subito dopo la
 * mezzanotte del primo del mese, "Mese" mostrava ancora quello precedente.
 */
export function intervalloPreset(preset: string, oggi: string): { from: string; to: string } {
  if (preset === "scorso") return meseScorso(oggi);
  if (preset === "7") {
    const da = new Date(`${oggi}T00:00:00Z`);
    da.setUTCDate(da.getUTCDate() - 6);
    return { from: da.toISOString().slice(0, 10), to: oggi };
  }
  return { from: `${oggi.slice(0, 7)}-01`, to: oggi };
}

/** Il giorno prima di `giorno` (YYYY-MM-DD), senza effetti di fuso o ora legale. */
export function giornoPrima(giorno: string): string {
  const d = new Date(`${giorno}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
