import type { Compleanno } from "../avvisi/compleanni.ts";
import { fineCompresa, giorno } from "./giorni-interi.ts";
import type { Evento } from "./types.ts";

// Compleanni di Radar mostrati nel calendario come eventi "tutto il giorno".
// Non sono righe di `eventi`: si calcolano al volo, uno per anno, quindi non si
// spostano e non si modificano da lì (si tolgono da /agenda/compleanni).

const PREFISSO = "compleanno:";
export const COLORE_COMPLEANNO = "#c2405c";
export const eCompleanno = (id: string) => id.startsWith(PREFISSO);

// Il 29 febbraio, negli anni non bisestili, si festeggia il 28.
export function dataCompleanno(c: Pick<Compleanno, "giorno" | "mese">, anno: number): string {
  const ultimo = new Date(Date.UTC(anno, c.mese, 0)).getUTCDate();
  return `${anno}-${String(c.mese).padStart(2, "0")}-${String(Math.min(c.giorno, ultimo)).padStart(2, "0")}`;
}

// `da` e `a` sono date YYYY-MM-DD, `a` esclusa.
export function compleanniNelPeriodo(lista: Compleanno[], da: string, a: string): Evento[] {
  const eventi: Evento[] = [];
  for (let anno = Number(da.slice(0, 4)); anno <= Number(a.slice(0, 4)); anno++) {
    for (const c of lista) {
      const data = dataCompleanno(c, anno);
      if (data < da || data >= a || (c.anno && anno < c.anno)) continue;
      const anni = c.anno ? anno - c.anno : 0;
      eventi.push({
        id: `${PREFISSO}${c.id}:${anno}`,
        titolo: `🎂 ${c.nome}${anni > 0 ? ` (${anni})` : ""}`,
        descrizione: anni > 0 ? `Compie ${anni} ${anni === 1 ? "anno" : "anni"}.` : "Compleanno",
        luogo: null,
        data_inizio: `${data}T00:00:00.000Z`,
        data_fine: fineCompresa(data),
        tutto_il_giorno: true,
        categoria: "personale",
        colore: COLORE_COMPLEANNO,
        google_event_id: null,
        source: "manuale",
        sync_status: "synced",
        created_at: "",
        updated_at: "",
      });
    }
  }
  return eventi;
}

const pulito = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Eventi e compleanni insieme. Se Google ha già lo stesso compleanno (dai
// contatti o scritto a mano) se ne mostra uno solo, quello di Radar.
export function unisciCompleanni(eventi: Evento[], compleanni: Evento[]): Evento[] {
  const doppione = (e: Evento) => {
    if (!e.tutto_il_giorno) return false;
    const t = pulito(e.titolo);
    if (!/complean|birthday|🎂/.test(t)) return false;
    return compleanni.some((c) => {
      if (giorno(c.data_inizio) !== giorno(e.data_inizio)) return false;
      const nome = pulito(c.titolo.replace("🎂 ", "").replace(/ \(\d+\)$/, ""));
      return t.includes(nome);
    });
  };
  return [...eventi.filter((e) => !doppione(e)), ...compleanni];
}
