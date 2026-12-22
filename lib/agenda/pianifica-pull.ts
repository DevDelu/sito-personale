import type { PulledGoogleEvent } from "./google-client.ts";

// Cosa scrivere davvero dopo aver letto gli eventi da Google. Prima ogni evento
// costava due giri al database, uno dopo l'altro: con più di mille eventi la sync
// superava i 5 minuti della funzione e veniva interrotta prima di salvare il
// syncToken, quindi ripartiva da capo ogni notte e non arrivava mai agli eventi
// da mandare a Google. Qui si confronta tutto insieme e si scrive solo ciò che cambia.

export type RigaLocale = {
  google_event_id: string;
  sync_status: string;
  titolo: string;
  descrizione: string | null;
  luogo: string | null;
  data_inizio: string;
  data_fine: string;
  tutto_il_giorno: boolean;
};

export type RigaGoogle = Omit<PulledGoogleEvent, "cancellato"> & { source: "google_sync"; sync_status: "synced" };

const stessaData = (a: string, b: string) => Date.parse(a) === Date.parse(b);

function uguale(r: RigaLocale, e: PulledGoogleEvent): boolean {
  return (
    r.titolo === e.titolo &&
    r.descrizione === e.descrizione &&
    r.luogo === e.luogo &&
    r.tutto_il_giorno === e.tutto_il_giorno &&
    stessaData(r.data_inizio, e.data_inizio) &&
    stessaData(r.data_fine, e.data_fine)
  );
}

export function pianificaPull(
  eventi: PulledGoogleEvent[],
  locali: RigaLocale[]
): { cancella: string[]; scrivi: RigaGoogle[] } {
  // Lo stesso evento può tornare in due pagine: vale l'ultimo.
  const ultimi = new Map(eventi.map((e) => [e.google_event_id, e]));
  const perId = new Map(locali.map((r) => [r.google_event_id, r]));
  const cancella: string[] = [];
  const scrivi: RigaGoogle[] = [];
  for (const [id, e] of ultimi) {
    const locale = perId.get(id);
    if (e.cancellato) {
      if (locale) cancella.push(id);
      continue;
    }
    // Una modifica fatta in Radar e non ancora mandata a Google è più recente: vince lei.
    if (locale && (locale.sync_status === "pending_push" || uguale(locale, e))) continue;
    scrivi.push({
      google_event_id: id,
      titolo: e.titolo,
      descrizione: e.descrizione,
      luogo: e.luogo,
      data_inizio: e.data_inizio,
      data_fine: e.data_fine,
      tutto_il_giorno: e.tutto_il_giorno,
      source: "google_sync",
      sync_status: "synced",
    });
  }
  return { cancella, scrivi };
}

export function aGruppi<T>(righe: T[], quante: number): T[][] {
  return Array.from({ length: Math.ceil(righe.length / quante) }, (_, i) => righe.slice(i * quante, (i + 1) * quante));
}
