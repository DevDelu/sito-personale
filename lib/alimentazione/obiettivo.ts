import type { FaseObiettivo, LivelloAttivita, Sesso } from "./types";

// Obiettivo di kcal: BMR (Mifflin-St Jeor) × attività ± fase. Puro: lo usano il
// server (getRiepilogoTdee) e l'anteprima in /altro/profilo, così i due numeri coincidono.

export const ATTIVITA: { valore: LivelloAttivita; nome: string; sotto: string; fattore: number }[] = [
  { valore: "sedentario", nome: "Non mi alleno", sotto: "Quasi sempre seduto", fattore: 1.2 },
  { valore: "leggero", nome: "Leggera", sotto: "1-3 allenamenti a settimana", fattore: 1.375 },
  { valore: "moderato", nome: "Moderata", sotto: "3-5 allenamenti a settimana", fattore: 1.55 },
  { valore: "attivo", nome: "Intensa", sotto: "6-7 allenamenti a settimana", fattore: 1.725 },
  { valore: "molto_attivo", nome: "Molto intensa", sotto: "Due al giorno o lavoro fisico", fattore: 1.9 },
];

export const FASI: { value: FaseObiettivo; label: string }[] = [
  { value: "deficit", label: "Dimagrire" },
  { value: "mantenimento", label: "Mantenere" },
  { value: "surplus", label: "Crescere" },
];

export const PERCENTUALI = [5, 10, 15, 20];
export const PERCENTUALE_INIZIALE = 10;

export function calcolaObiettivo(d: {
  pesoKg: number;
  altezzaCm: number;
  eta: number;
  sesso: Sesso;
  attivita: LivelloAttivita;
  fase: FaseObiettivo;
  percentuale: number;
}): { bmr: number; tdee: number; targetKcal: number } {
  const bmr = 10 * d.pesoKg + 6.25 * d.altezzaCm - 5 * d.eta + (d.sesso === "M" ? 5 : -161);
  const tdee = bmr * (ATTIVITA.find((a) => a.valore === d.attivita)?.fattore ?? 1.2);
  const segno = d.fase === "surplus" ? 1 : d.fase === "deficit" ? -1 : 0;
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetKcal: Math.round(tdee * (1 + (segno * d.percentuale) / 100)),
  };
}

// Le scelte arrivano da un modulo: null se una non esiste. Mantenendo, la percentuale è 0.
export function leggiScelte(
  attivita: string,
  fase: string,
  percentuale: string
): { attivita: LivelloAttivita; fase: FaseObiettivo; percentuale: number } | null {
  const a = ATTIVITA.find((x) => x.valore === attivita);
  const f = FASI.find((x) => x.value === fase);
  if (!a || !f) return null;
  if (f.value === "mantenimento") return { attivita: a.valore, fase: f.value, percentuale: 0 };
  const p = Number(percentuale);
  return PERCENTUALI.includes(p) ? { attivita: a.valore, fase: f.value, percentuale: p } : null;
}
