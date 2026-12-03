// Confronto del periodo scelto con quello immediatamente precedente della stessa durata
// (un mese di calendario intero si confronta con il mese di calendario precedente).
import { meseScorso } from "./mese-scorso.ts";

const GIORNO_MS = 24 * 60 * 60 * 1000;

function giorniTra(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / GIORNO_MS) + 1;
}

function aggiungiGiorni(iso: string, giorni: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + giorni * GIORNO_MS).toISOString().slice(0, 10);
}

/** Mese intero → mese precedente; altrimenti stessa durata. null se le date non sono valide. */
export function periodoPrecedente(from: string, to: string): { from: string; to: string } | null {
  const durata = giorniTra(from, to);
  if (!Number.isFinite(durata) || durata < 1) return null;
  // Con la stessa durata novembre saltava il 1° ottobre, dove di solito c'è l'affitto.
  const meseIntero =
    from.endsWith("-01") && from.slice(0, 7) === to.slice(0, 7) && aggiungiGiorni(to, 1).endsWith("-01");
  if (meseIntero) return meseScorso(from);
  return { from: aggiungiGiorni(from, -durata), to: aggiungiGiorni(from, -1) };
}

/** Variazione in % arrotondata; null se il periodo precedente è zero (niente divisione per zero). */
export function variazionePercentuale(attuale: number, precedente: number): number | null {
  if (!Number.isFinite(attuale) || !Number.isFinite(precedente) || precedente === 0) return null;
  return Math.round(((attuale - precedente) / Math.abs(precedente)) * 100);
}
