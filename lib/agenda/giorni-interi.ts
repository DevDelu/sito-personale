// Eventi "tutto il giorno": nell'app la fine è l'ultimo giorno compreso
// (salvata come 23:59:59.999Z). Google invece indica il giorno dopo. Qui si
// converte in entrambi i versi.
//
// Le righe già salvate dalla sincronizzazione hanno la fine di Google: si
// riconoscono perché cadono a mezzanotte UTC esatta di un giorno successivo
// all'inizio, cosa che l'app non scrive mai.

const ORA_MS = 60 * 60 * 1000;
const GIORNO_MS = 24 * ORA_MS;

export const giorno = (iso: string): string => iso.slice(0, 10);

export function spostaGiorno(data: string, quanti: number): string {
  return new Date(Date.parse(`${data}T00:00:00Z`) + quanti * GIORNO_MS).toISOString().slice(0, 10);
}

function fineAllaGoogle(inizio: string, fine: string): boolean {
  const t = Date.parse(fine);
  return t % GIORNO_MS === 0 && new Date(t).toISOString().slice(0, 10) > giorno(inizio);
}

export function ultimoGiorno(inizio: string, fine: string): string {
  if (fineAllaGoogle(inizio, fine)) return spostaGiorno(new Date(fine).toISOString().slice(0, 10), -1);
  return giorno(fine);
}

export const fineCompresa = (ultimo: string): string => `${ultimo}T23:59:59.999Z`;

// La fine nel formato di Google e di FullCalendar: il primo giorno escluso.
export function giornoDopoLaFine(inizio: string, fine: string): string {
  return spostaGiorno(ultimoGiorno(inizio, fine), 1);
}

export function normalizzaEvento<T extends { data_inizio: string; data_fine: string; tutto_il_giorno: boolean }>(
  evento: T
): T {
  if (!evento.tutto_il_giorno) return evento;
  const primo = primoGiorno(evento.data_inizio);
  const ultimo = ultimoGiorno(evento.data_inizio, evento.data_fine);
  return {
    ...evento,
    data_inizio: primo === giorno(evento.data_inizio) ? evento.data_inizio : `${primo}T00:00:00.000Z`,
    data_fine: fineCompresa(ultimo > primo ? ultimo : primo),
  };
}

// Il vecchio trascinamento salvava la mezzanotte italiana, cioè le 22:00 o le
// 23:00 UTC del giorno prima: per quelle righe vale il giorno dopo. La loro
// fine (esclusa) cade invece già sull'ultimo giorno.
function primoGiorno(inizio: string): string {
  const t = Date.parse(inizio);
  const resto = t % GIORNO_MS;
  const mezzanotteItaliana = resto === GIORNO_MS - 2 * ORA_MS || resto === GIORNO_MS - ORA_MS;
  return mezzanotteItaliana ? spostaGiorno(new Date(t).toISOString().slice(0, 10), 1) : giorno(inizio);
}

// Date da salvare dopo un trascinamento nel calendario, a partire dalle
// stringhe "AAAA-MM-GG" di FullCalendar (fine esclusa, assente se un giorno).
// Convertire le sue Date in ISO toglierebbe un giorno in Italia.
export function dateDaCalendario(startStr: string, endStr: string): { data_inizio: string; data_fine: string } {
  const inizio = giorno(startStr);
  const ultimo = endStr && giorno(endStr) > inizio ? spostaGiorno(giorno(endStr), -1) : inizio;
  return { data_inizio: `${inizio}T00:00:00.000Z`, data_fine: fineCompresa(ultimo) };
}

// Per un giorno intero nato da due orari (barra rapida) conta il giorno del
// telefono: dopo mezzanotte quello UTC è ancora il giorno prima.
export function giorniInteriDaOrari(inizio: Date, fine: Date): { data_inizio: string; data_fine: string } {
  const locale = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const primo = locale(inizio);
  // "domani", senza fine detta, ha come fine un'ora dopo: non è un secondo giorno.
  const durataBreve = fine.getTime() - inizio.getTime() <= 60 * 60 * 1000;
  const ultimo = durataBreve || locale(fine) < primo ? primo : locale(fine);
  return { data_inizio: `${primo}T00:00:00.000Z`, data_fine: fineCompresa(ultimo) };
}
