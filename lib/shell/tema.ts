// Tema dell'area privata: chiaro di giorno e scuro dal tramonto all'alba, da solo
// (scelta di Lorenzo, 23/12/2026). Il pulsante sole/luna vale fino al cambio
// successivo, poi si torna automatici. Il sito pubblico tiene la sua regola di prima.
// Puro e testato (tema.test.ts): nessuna posizione chiesta al telefono, vale il Nord Italia.

export const CHIAVE_TEMA_APP = "tema-app";
const PERCORSI_APP = "oggi|spese|investimenti|agenda|alimentazione|allenamenti|carte|altro|assistente|feedback|impostazioni|prompt|trading|login|reset-password";

// Altezza del sole in gradi. Non deve usare nulla di esterno: il suo testo finisce
// anche nello script in testa alla pagina, che decide il tema prima del primo fotogramma.
export function altezzaSole(ms: number): number {
  const d = new Date(ms);
  const r = Math.PI / 180;
  const n = (ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1;
  const b = (2 * Math.PI * (n - 81)) / 364;
  const equazione = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const inclinazione = -23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365) * r;
  const minuti = d.getUTCHours() * 60 + d.getUTCMinutes() + 4 * 7.7 + equazione;
  const ora = (minuti / 4 - 180) * r;
  return Math.asin(Math.sin(45 * r) * Math.sin(inclinazione) + Math.cos(45 * r) * Math.cos(inclinazione) * Math.cos(ora)) / r;
}

const ORIZZONTE = -0.83;
export const eBuio = (ms: number) => altezzaSole(ms) < ORIZZONTE;

// Quando il tema cambierà da solo: la prossima alba o il prossimo tramonto.
export function prossimoCambio(ms: number): number {
  const adesso = eBuio(ms);
  for (let t = ms + 60_000; t < ms + 86_400_000; t += 60_000) if (eBuio(t) !== adesso) return t;
  return ms + 86_400_000;
}

// La scelta a mano ("dark|<scadenza>") vale fino alla scadenza.
export function temaApp(ms: number, scelta: string | null): "light" | "dark" {
  const [tema, fino] = (scelta ?? "").split("|");
  if ((tema === "light" || tema === "dark") && ms < Number(fino)) return tema;
  return eBuio(ms) ? "dark" : "light";
}

export const sceltaTema = (tema: "light" | "dark", ms: number) => `${tema}|${prossimoCambio(ms)}`;

export const SCRIPT_TEMA = `var a=${altezzaSole.toString()},r=document.documentElement,o=Date.now(),t;if(/^\\/(${PERCORSI_APP})(\\/|$)/.test(location.pathname)){t=(localStorage.getItem("${CHIAVE_TEMA_APP}")||"").split("|");t=(t[0]==="light"||t[0]==="dark")&&o<Number(t[1])?t[0]:a(o)<${ORIZZONTE}?"dark":"light"}else t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");r.setAttribute("data-theme",t);`;
