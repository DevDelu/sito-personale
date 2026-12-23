import { oreSonno } from "../garmin/dati.ts";
import { eBuio, prossimoCambio } from "../shell/tema.ts";

// Una riga personale sotto il saluto: cambia ogni ora e toccandola si passa alla
// prossima. Solo cose vere già lette dalla home (nessuna query in più): un dato che
// manca non produce la sua riga. Puro, testato in curiosita.test.ts.

export type Curiosita = { prima: string; valore: string; dopo: string; importo?: boolean };

export type DatiCuriosita = {
  oggi: string;
  istante: number;
  passi: number | null;
  obiettivoPassi: number;
  sonnoMin: number | null;
  kcal: { mangiate: number; target: number | null } | null;
  mese: { speso: number; prima: number | null; nomePrima: string } | null;
  ultimoAllenamento: string | null;
};

const intero = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0, useGrouping: "always" }).format(n);
const giorno = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const oraItalia = (ms: number) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));

export function curiosita(d: DatiCuriosita): Curiosita[] {
  const righe: Curiosita[] = [];
  if (d.passi !== null) {
    const mancano = d.obiettivoPassi - d.passi;
    righe.push({ prima: "Hai fatto ", valore: `${intero(d.passi)} passi`, dopo: mancano > 0 ? `, ne mancano ${intero(mancano)}.` : ": obiettivo raggiunto." });
  }
  if (d.sonnoMin !== null) righe.push({ prima: "Stanotte hai dormito ", valore: oreSonno(d.sonnoMin), dopo: "." });

  const cambio = prossimoCambio(d.istante);
  righe.push(eBuio(d.istante) ? { prima: "Il sole torna alle ", valore: oraItalia(cambio), dopo: "." } : { prima: "Oggi il sole tramonta alle ", valore: oraItalia(cambio), dopo: "." });

  if (d.mese?.prima) {
    const scarto = Math.round(d.mese.speso - d.mese.prima);
    if (scarto !== 0) righe.push({ prima: "Questo mese hai speso ", valore: `${intero(Math.abs(scarto))} € in ${scarto > 0 ? "più" : "meno"}`, dopo: ` di ${d.mese.nomePrima} a oggi.`, importo: true });
  }
  if (d.kcal?.target && d.kcal.mangiate > 0 && d.kcal.target > d.kcal.mangiate) {
    righe.push({ prima: "Per oggi ti restano ", valore: `${intero(d.kcal.target - d.kcal.mangiate)} kcal`, dopo: "." });
  }
  if (d.ultimoAllenamento) {
    const fa = giorno(d.oggi) - giorno(d.ultimoAllenamento);
    // Oltre due settimane diventerebbe un rimprovero, non una curiosità.
    if (fa >= 0 && fa <= 14) righe.push({ prima: "Ultimo allenamento: ", valore: fa === 0 ? "oggi" : fa === 1 ? "ieri" : `${fa} giorni fa`, dopo: "." });
  }
  const anno = d.oggi.slice(0, 4);
  const restano = giorno(`${anno}-12-31`) - giorno(d.oggi);
  righe.push(
    restano === 0
      ? { prima: "Oggi è ", valore: `l'ultimo giorno del ${anno}`, dopo: "." }
      : { prima: restano === 1 ? "Manca " : "Mancano ", valore: restano === 1 ? "un giorno" : `${restano} giorni`, dopo: ` alla fine del ${anno}.` }
  );
  return righe;
}
