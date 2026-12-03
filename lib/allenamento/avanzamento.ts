// Indice del passo successivo ancora da fare. Dopo un "Salta" e un ricaricamento
// della pagina i passi dopo quello corrente possono essere già completi: senza
// scavalcarli la sessione resterebbe su una schermata senza card.
export function prossimoDaFare<T>(passi: readonly T[], da: number, completato: (passo: T) => boolean): number {
  let i = da + 1;
  while (i < passi.length && completato(passi[i])) i++;
  return Math.min(i, passi.length);
}
