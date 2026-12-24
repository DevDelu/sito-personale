// I campi con decimali sono di testo: un type="number" rifiuta la virgola italiana.
// Questi pattern fanno la parte di min e step nella validazione del modulo.
export const PATTERN_EURO = "(?=.*[1-9])([0-9]+([.,][0-9]{0,2})?|[.,][0-9]{1,2})";
export const PATTERN_EURO_O_ZERO = "[0-9]+([.,][0-9]{0,2})?|[.,][0-9]{1,2}";
export const PATTERN_POSITIVO = "(?=.*[1-9])([0-9]+([.,][0-9]*)?|[.,][0-9]+)";
export const PATTERN_DECIMALE = "[0-9]+([.,][0-9]*)?|[.,][0-9]+";

/** "12,5" e "12.5" valgono 12.5; vuoto o non valido (anche "1.234,56") è null. */
export function leggiDecimale(testo: string): number | null {
  const t = testo.trim();
  if (!/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(t)) return null;
  return Number(t.replace(",", "."));
}

/** Vero se il campo si può salvare: vuoto oppure un numero. */
export function decimaleSalvabile(testo: string): boolean {
  return testo.trim() === "" || leggiDecimale(testo) !== null;
}

/** Valore salvato, scritto nel campo con la virgola. */
export function scriviDecimale(n: number): string {
  return String(n).replace(".", ",");
}
