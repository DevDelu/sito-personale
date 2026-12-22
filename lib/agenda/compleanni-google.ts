import type { Compleanno } from "../avvisi/compleanni.ts";
import { dataCompleanno } from "./compleanni-calendario.ts";
import { spostaGiorno } from "./giorni-interi.ts";

// Compleanni di Radar copiati su Google Calendar come eventi annuali.
// L'id dell'evento lo decide Radar (Google accetta a-v e 0-9): riprovare dopo
// un errore a metà non crea doppioni.
export const idGoogleCompleanno = (id: string) => `radarc${id.replaceAll("-", "").toLowerCase()}`;

export function corpoCompleanno(c: Compleanno, anno: number) {
  const data = dataCompleanno(c, anno);
  const bisestile = c.giorno === 29 && c.mese === 2;
  return {
    id: idGoogleCompleanno(c.id),
    status: "confirmed",
    summary: `🎂 Compleanno di ${c.nome}`,
    description: c.anno ? `Nato/a nel ${c.anno}. Aggiunto da Radar.` : "Aggiunto da Radar.",
    start: { date: data },
    end: { date: spostaGiorno(data, 1) },
    recurrence: [bisestile ? "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "RRULE:FREQ=YEARLY"],
    transparency: "transparent",
    // Gli avvisi li manda Radar: niente doppia notifica da Google.
    reminders: { useDefault: false, overrides: [] },
    // Le ripetizioni ereditano questo segno: al ritorno la sync le salta.
    extendedProperties: { private: { radarCompleanno: c.id } },
  };
}
