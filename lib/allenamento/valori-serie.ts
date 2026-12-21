// Valori con cui parte il form di una serie a ripetizioni: quelli appena usati
// nella serie precedente dello stesso esercizio, altrimenti il target della
// scheda. Senza, ogni serie ripartiva dal target e "Completa serie" salvava
// numeri mai eseguiti.

type Target = { target_rip_min: number | null; target_rip_max: number | null; target_peso: number | null };
export type SerieFatta = { rip_effettive?: number | null; peso_effettivo?: number | null };

export function valoriIniziali(target: Target, precedente?: SerieFatta): { rip: string; peso: string } {
  const testo = (n: number | null | undefined) => (n == null ? "" : String(n));
  if (precedente) return { rip: testo(precedente.rip_effettive), peso: testo(precedente.peso_effettivo) };
  return { rip: testo(target.target_rip_max ?? target.target_rip_min), peso: testo(target.target_peso) };
}
