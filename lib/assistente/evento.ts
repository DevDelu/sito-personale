import { mezzanotteItaliaEpoch } from "../cron/data-italia.ts";
import { fineCompresa } from "../agenda/giorni-interi.ts";

// Evento dettato all'assistente → date da salvare in `eventi`. Puro, testato.
// Il modello dà giorno e ora italiani; qui si controlla e si converte in UTC.

export type EventoBozza = { inizio: string; fine: string; tutto_il_giorno: boolean; luogo: string | null };

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ORA = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function dataReale(v: unknown): v is string {
  if (typeof v !== "string" || !DATA.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

const roma = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// "2026-12-24" + "15:30" ora italiana → ISO UTC, ora legale compresa.
export function istanteRoma(data: string, ora: string): string {
  const m = ORA.exec(ora)!;
  const minuti = Number(m[1]) * 60 + Number(m[2]);
  const base = (mezzanotteItaliaEpoch(data) + minuti * 60) * 1000;
  // Nel giorno del cambio dell'ora le ore dopo le 3 sono spostate di una.
  const [h, min] = roma.format(new Date(base)).split(":").map(Number);
  const scarto = (((minuti - (h * 60 + min) + 720) % 1440) + 1440) % 1440 - 720;
  return new Date(base + scarto * 60_000).toISOString();
}

export function leggiEvento(
  a: { data?: unknown; ora_inizio?: unknown; ora_fine?: unknown; data_fine?: unknown; luogo?: unknown },
  oggi: string
): EventoBozza | { errore: string } {
  if (!dataReale(a.data)) return { errore: "Manca il giorno, o non è valido: chiedi quando." };
  if (a.data < oggi) return { errore: `${a.data} è già passato: chiedi conferma del giorno.` };
  if (Number(a.data.slice(0, 4)) > Number(oggi.slice(0, 4)) + 5) return { errore: "Data troppo lontana: chiedi conferma del giorno." };
  const luogo = typeof a.luogo === "string" && a.luogo.trim() ? a.luogo.trim().slice(0, 200) : null;
  const ultimo = a.data_fine ?? a.data;
  if (!dataReale(ultimo) || ultimo < a.data) return { errore: "Giorno di fine non valido." };

  if (a.ora_inizio === undefined || a.ora_inizio === null || a.ora_inizio === "") {
    return { inizio: `${a.data}T00:00:00.000Z`, fine: fineCompresa(ultimo), tutto_il_giorno: true, luogo };
  }
  if (typeof a.ora_inizio !== "string" || !ORA.test(a.ora_inizio)) return { errore: "Ora di inizio non valida: usa HH:MM." };
  const inizio = istanteRoma(a.data, a.ora_inizio);
  let fine = new Date(Date.parse(inizio) + 3_600_000).toISOString();
  if (typeof a.ora_fine === "string" && a.ora_fine) {
    if (!ORA.test(a.ora_fine)) return { errore: "Ora di fine non valida: usa HH:MM." };
    fine = istanteRoma(ultimo, a.ora_fine);
    // "dalle 22 all'1": finisce il giorno dopo.
    if (fine <= inizio) fine = istanteRoma(new Date(Date.parse(`${ultimo}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10), a.ora_fine);
  }
  return { inizio, fine, tutto_il_giorno: false, luogo };
}

const giornoLungo = (iso: string, fuso: string) =>
  new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: fuso }).format(new Date(iso));

export function riepilogoEvento(titolo: string, e: EventoBozza): string {
  const fuso = e.tutto_il_giorno ? "UTC" : "Europe/Rome";
  const da = giornoLungo(e.inizio, fuso);
  const a = giornoLungo(e.fine, fuso);
  const ore = (iso: string) => roma.format(new Date(iso));
  const quando = e.tutto_il_giorno
    ? da === a
      ? `${da}, tutto il giorno`
      : `da ${da} a ${a}`
    : `${da}, ${ore(e.inizio)}–${ore(e.fine)}`;
  return `📅 Evento: ${titolo}\n🕑 ${quando}${e.luogo ? `\n📍 ${e.luogo}` : ""}`;
}
