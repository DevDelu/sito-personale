// Le conferme di importazione ricevono dal browser le righe già lette
// dall'anteprima: prima di scriverle si ricontrollano qui, sul server, senza
// fidarsi del client (tipi, importi, date, lunghezze dei testi).

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RIGHE = 5000;
const MAX_IMPORTO = 10_000_000;
const MAX_TESTO = 500;

function dataValida(v: unknown): v is string {
  if (typeof v !== "string" || !DATA_ISO.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function numeroIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) && v > min && v <= max;
}

function testoOpzionale(v: unknown, max = MAX_TESTO): boolean {
  return v === null || v === undefined || (typeof v === "string" && v.length <= max);
}

export type EsitoValidazione = { ok: true } | { ok: false; errore: string };

function controllaElenco(righe: unknown, controlla: (r: Record<string, unknown>) => string | null): EsitoValidazione {
  if (!Array.isArray(righe) || righe.length === 0) return { ok: false, errore: "Nessuna riga da importare." };
  if (righe.length > MAX_RIGHE) return { ok: false, errore: `Troppe righe (massimo ${MAX_RIGHE}).` };
  for (let i = 0; i < righe.length; i++) {
    const r = righe[i];
    if (!r || typeof r !== "object") return { ok: false, errore: `Riga ${i + 1}: formato non valido.` };
    const problema = controlla(r as Record<string, unknown>);
    if (problema) return { ok: false, errore: `Riga ${i + 1}: ${problema}` };
  }
  return { ok: true };
}

const FONTI = new Set(["crypto", "intesa", "traderepublic"]);

export function validaRigheSpese(righe: unknown): EsitoValidazione {
  return controllaElenco(righe, (r) => {
    if (r.tipo !== "spesa" && r.tipo !== "entrata") return "tipo non valido.";
    if (!dataValida(r.data)) return "data non valida.";
    if (!numeroIn(r.importo, 0, MAX_IMPORTO)) return "importo non valido.";
    if (typeof r.categoria !== "string" || !r.categoria.trim() || r.categoria.length > 100) return "categoria non valida.";
    if (typeof r.titolo !== "string" || !r.titolo.trim() || r.titolo.length > MAX_TESTO) return "titolo non valido.";
    if (!testoOpzionale(r.descrizione) || !testoOpzionale(r.nominativo) || !testoOpzionale(r.dettaglio)) {
      return "testo troppo lungo.";
    }
    if (typeof r.fonte !== "string" || !FONTI.has(r.fonte)) return "fonte non valida.";
    if (!testoOpzionale(r.categoriaSuggerita, 100)) return "categoria suggerita non valida.";
    return null;
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validaRigheTransazioni(righe: unknown): EsitoValidazione {
  return controllaElenco(righe, (r) => {
    if (typeof r.asset_id !== "string" || !UUID.test(r.asset_id)) return "asset non valido.";
    if (r.tipo !== "buy" && r.tipo !== "sell") return "tipo non valido.";
    if (!numeroIn(r.quantita, 0, 1e12)) return "quantità non valida.";
    if (r.prezzo_unitario !== null && !numeroIn(r.prezzo_unitario, 0, MAX_IMPORTO)) return "prezzo non valido.";
    if (!dataValida(r.data)) return "data non valida.";
    if (!testoOpzionale(r.note)) return "nota troppo lunga.";
    return null;
  });
}

// Elenco di id per azioni in blocco: solo uuid, senza doppioni, entro un tetto.
export function idValidi(v: unknown, max = 1000): string[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > max) return null;
  if (!v.every((x) => typeof x === "string" && UUID.test(x))) return null;
  return [...new Set(v as string[])];
}
