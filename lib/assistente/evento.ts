import { fineCompresa, spostaGiorno } from "../agenda/giorni-interi.ts";

// Dall'evento detto a voce ("domani alle 15 dentista") alla riga dell'Agenda.
// Pura e testata: gli orari detti sono italiani, nel database vanno in UTC.

export const CATEGORIE_EVENTO = ["ferie", "visita", "scadenza", "personale", "altro"] as const;

export type EventoProposto = {
  titolo: string;
  descrizione: string | null;
  luogo: string | null;
  data_inizio: string;
  data_fine: string;
  tutto_il_giorno: boolean;
  categoria: (typeof CATEGORIE_EVENTO)[number];
};

// Oltre questi limiti è quasi sempre un anno sbagliato dal modello.
const GIORNI_INDIETRO = 31;
const GIORNI_AVANTI = 3 * 366;

const testo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function dataReale(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// "9:00", "09.30", "15" → "HH:MM"; null se non è un'ora.
export function oraValida(v: unknown): string | null {
  const m = typeof v === "string" ? /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(v.trim()) : null;
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}

function scartoRoma(istante: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Rome",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(istante))
      .map((x) => [x.type, x.value])
  );
  return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - istante;
}

// Ora italiana → istante UTC, ora legale compresa.
export function romaInUtc(data: string, ora: string): string {
  const comeUtc = Date.parse(`${data}T${ora}:00Z`);
  const primo = comeUtc - scartoRoma(comeUtc);
  return new Date(comeUtc - scartoRoma(primo)).toISOString();
}

const nulla = (v: unknown) => v === undefined || v === null || v === "";

export function costruisciEvento(
  args: Record<string, unknown>,
  oggi: string
): { evento: EventoProposto; data: string } | { errore: string } {
  const titolo = testo(args.titolo, 200);
  if (!titolo) return { errore: "Manca il titolo dell'evento." };
  const data = args.data;
  if (!dataReale(data)) return { errore: "Manca il giorno, o non è valido: chiedilo a Lorenzo." };
  if (data < spostaGiorno(oggi, -GIORNI_INDIETRO) || data > spostaGiorno(oggi, GIORNI_AVANTI)) {
    return { errore: `La data ${data} è troppo lontana da oggi (${oggi}): controlla l'anno.` };
  }
  if (!nulla(args.data_fine) && !dataReale(args.data_fine)) return { errore: "Ultimo giorno non valido." };
  const dataFine = nulla(args.data_fine) ? data : (args.data_fine as string);
  if (dataFine < data) return { errore: "L'evento finisce prima di iniziare." };

  const base = {
    titolo,
    descrizione: testo(args.descrizione, 1000) || null,
    luogo: testo(args.luogo, 200) || null,
    categoria: CATEGORIE_EVENTO.find((c) => c === args.categoria) ?? ("personale" as const),
  };

  if (nulla(args.ora_inizio)) {
    return {
      data,
      evento: { ...base, tutto_il_giorno: true, data_inizio: `${data}T00:00:00.000Z`, data_fine: fineCompresa(dataFine) },
    };
  }

  const inizio = oraValida(args.ora_inizio);
  if (!inizio) return { errore: "Ora di inizio non valida: usa HH:MM." };
  const data_inizio = romaInUtc(data, inizio);
  let data_fine = new Date(Date.parse(data_inizio) + 60 * 60 * 1000).toISOString(); // senza fine detta: un'ora
  if (!nulla(args.ora_fine)) {
    const fine = oraValida(args.ora_fine);
    if (!fine) return { errore: "Ora di fine non valida: usa HH:MM." };
    // "dalle 22 all'una" finisce il giorno dopo.
    const giornoFine = dataFine === data && fine <= inizio ? spostaGiorno(data, 1) : dataFine;
    data_fine = romaInUtc(giornoFine, fine);
  } else if (dataFine > data) {
    data_fine = romaInUtc(dataFine, inizio);
  }
  return { data, evento: { ...base, tutto_il_giorno: false, data_inizio, data_fine } };
}

export function riepilogoEvento(e: EventoProposto): string {
  const giorno = (iso: string, timeZone: string) =>
    new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(iso));
  const ora = (iso: string) =>
    new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Rome" }).format(new Date(iso));
  const fuso = e.tutto_il_giorno ? "UTC" : "Europe/Rome";
  const da = giorno(e.data_inizio, fuso);
  const a = giorno(e.data_fine, fuso);
  const quando = e.tutto_il_giorno
    ? da === a
      ? `${da}, tutto il giorno`
      : `da ${da} a ${a}`
    : da === a
      ? `${da}, ${ora(e.data_inizio)}–${ora(e.data_fine)}`
      : `${da} ${ora(e.data_inizio)} – ${a} ${ora(e.data_fine)}`;
  return `📅 Evento: ${e.titolo}\n${quando}${e.luogo ? `\n📍 ${e.luogo}` : ""}`;
}
