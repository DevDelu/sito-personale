import { aTempo } from "./passi.ts";
import type { SchedaEsercizioConNome, TipoMetrica, TipoRiga } from "./types.ts";

// Quali valori ha senso mostrare per un esercizio della scheda. Un campo fuori
// dall'elenco compare lo stesso se ha già un valore (es. trazioni con zavorra).
export type CampoNumerico =
  | "target_serie" | "target_rip_min" | "target_rip_max" | "target_peso" | "target_tempo_sec"
  | "riposo_sec" | "rounds" | "lavoro_sec" | "pausa_sec";

type Campo = { campo: CampoNumerico; etichetta: string; unita?: string };
const TUTTI: Campo[] = [
  { campo: "rounds", etichetta: "Round" },
  { campo: "lavoro_sec", etichetta: "Lavoro", unita: "s" },
  { campo: "pausa_sec", etichetta: "Pausa", unita: "s" },
  { campo: "target_serie", etichetta: "Serie" },
  { campo: "target_rip_min", etichetta: "Rip. da" },
  { campo: "target_rip_max", etichetta: "a" },
  { campo: "target_peso", etichetta: "Peso", unita: "kg" },
  { campo: "target_tempo_sec", etichetta: "Tempo", unita: "s" },
  { campo: "riposo_sec", etichetta: "Riposo", unita: "s" },
];

export function campiUtili(tipo: TipoRiga, metrica: TipoMetrica): CampoNumerico[] {
  if (tipo === "circuito") return ["rounds", "lavoro_sec", "pausa_sec"];
  if (tipo === "stretching") return ["target_tempo_sec"];
  if (metrica === "tempo") return ["target_serie", "target_tempo_sec", "riposo_sec"];
  const base: CampoNumerico[] = ["target_serie", "target_rip_min", "target_rip_max", "riposo_sec"];
  return metrica === "serie_rip_peso" ? [...base, "target_peso"] : base;
}

// In un circuito serie e riposo li decide il blocco (giri e pausa), non la riga.
export function campiVisibili(r: SchedaEsercizioConNome): Campo[] {
  if (r.giri) {
    const campi: CampoNumerico[] = aTempo(r) ? ["target_tempo_sec"] : ["target_rip_min", "target_rip_max"];
    return TUTTI.filter((c) => campi.includes(c.campo) || (c.campo === "target_peso" && r.tipo_metrica === "serie_rip_peso"));
  }
  const utili = campiUtili(r.tipo_riga, r.tipo_metrica);
  return TUTTI.filter((c) => utili.includes(c.campo) || r[c.campo] !== null);
}

// "" = togli il valore, undefined = non è un numero valido.
export function valoreCampo(testo: string, campo: CampoNumerico): number | null | undefined {
  const t = testo.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 9999) return undefined;
  if (campo !== "target_peso" && !Number.isInteger(n)) return undefined;
  return n;
}

// Valori di partenza di un esercizio appena aggiunto: gli stessi dell'ultimo
// simile nella scheda, altrimenti una base ragionevole da ritoccare nella riga.
export function valoriIniziali(metrica: TipoMetrica, righe: SchedaEsercizioConNome[]) {
  const simile = [...righe].reverse().find((r) => r.tipo_riga === "normale" && r.tipo_metrica === metrica);
  const aTempo = metrica === "tempo";
  return {
    tipo_riga: "normale" as const,
    target_serie: simile?.target_serie ?? 3,
    target_rip_min: aTempo ? null : (simile?.target_rip_min ?? 8),
    target_rip_max: aTempo ? null : (simile?.target_rip_max ?? 10),
    target_peso: null,
    target_tempo_sec: aTempo ? (simile?.target_tempo_sec ?? 30) : null,
    riposo_sec: simile?.riposo_sec ?? 90,
    rounds: null,
    lavoro_sec: null,
    pausa_sec: null,
    zona_corporea: null,
    note: null,
    giri: null,
    pausa_giro_sec: null,
    per_lato: false,
  };
}

const pulito = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Ricerca senza accenti e in qualsiasi ordine; prima chi inizia con il testo.
export function cercaEsercizi<T extends { nome: string }>(catalogo: T[], testo: string, max = 8): T[] {
  const q = pulito(testo);
  const parole = q.split(/\s+/).filter(Boolean);
  return catalogo
    .filter((e) => parole.every((p) => pulito(e.nome).includes(p)))
    .sort((a, b) => Number(pulito(b.nome).startsWith(q)) - Number(pulito(a.nome).startsWith(q)) || a.nome.localeCompare(b.nome, "it"))
    .slice(0, max);
}
export const stessoNome = (a: string, b: string) => pulito(a) === pulito(b);
