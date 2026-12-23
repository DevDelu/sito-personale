// Suggerimento per Whisper: le parole che Lorenzo usa davvero (negozi, cibi,
// categorie), così "Conad" non diventa "con Ada". Puro, testato.

// Il limite di Groq è 224 token: in italiano ~3 caratteri a token, con margine.
const MAX_CARATTERI = 600;
const MAX_CONTESTO = 160;

// "Pv0437", "Paypal *Itunesappst Apple", "SITAF (2)": codici che nessuno pronuncia.
export function nomePronunciabile(titolo: string): string | null {
  const t = titolo
    .replace(/^(sum ?up|paypal|mgp|sq)\s*\*\s*/i, "")
    .replace(/\(\d+\)/g, "")
    .replace(/\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|snc|sas)(?=\s|$)\.?/gi, "")
    .replace(/[*_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < 3 || t.length > 28 || /\d/.test(t) || /addebito|bonifico|mandato/i.test(t)) return null;
  return t;
}

// I nomi in ordine di importanza: si tagliano quelli in fondo. `ultimaRisposta` è
// l'ultima cosa detta dall'assistente ("Vuoi confermare?"): dà il senso alla risposta.
export function suggerimentoTrascrizione(nomi: string[], ultimaRisposta = ""): string {
  const inizio = "Lorenzo parla in italiano con Radar, la sua app: registra pasti, spese in euro, eventi in agenda; conferma o annulla.";
  const contesto = ultimaRisposta.replace(/\s+/g, " ").trim().slice(-MAX_CONTESTO);
  const spazio = MAX_CARATTERI - inizio.length - contesto.length - 12;
  const visti = new Set<string>();
  const scelti: string[] = [];
  let usati = 0;
  for (const nome of nomi) {
    const chiave = nome.toLowerCase();
    if (visti.has(chiave)) continue;
    if (usati + nome.length + 2 > spazio) break;
    visti.add(chiave);
    scelti.push(nome);
    usati += nome.length + 2;
  }
  return [inizio, scelti.length ? `Parole: ${scelti.join(", ")}.` : "", contesto].filter(Boolean).join(" ");
}

function soloParole(t: string): string {
  return t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Nel silenzio Whisper può ripetere il suggerimento: 5 o più parole di fila
// identiche non le ha dette Lorenzo.
export function ripeteSuggerimento(testo: string, suggerimento: string): boolean {
  const t = soloParole(testo);
  return t.split(" ").length >= 5 && ` ${soloParole(suggerimento)} `.includes(` ${t} `);
}

export type Segmento = { text?: string; no_speech_prob?: number; avg_logprob?: number };

// Toglie i pezzi in cui Whisper stesso dice "probabilmente non parlava nessuno"
// e non è sicuro delle parole (le stesse soglie del programma originale).
export function testoDaSegmenti(segmenti: Segmento[]): string {
  return segmenti
    .filter((s) => !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -1))
    .map((s) => (s.text ?? "").trim())
    .filter(Boolean)
    .join(" ");
}
