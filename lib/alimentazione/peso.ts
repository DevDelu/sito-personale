// Peso scritto a mano: virgola o punto, con o senza "kg". Null se non è un peso.
export function leggiPeso(testo: string): number | null {
  const pulito = testo.trim().replace(/\s*kg$/i, "").replace(",", ".");
  if (!/^\d{2,3}(\.\d*)?$/.test(pulito)) return null;
  const kg = Math.round(Number(pulito) * 10) / 10;
  return kg >= 30 && kg <= 300 ? kg : null;
}
