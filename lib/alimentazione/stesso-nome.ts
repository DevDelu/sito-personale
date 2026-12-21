// Cercare un nome "uguale senza badare alle maiuscole" con `ilike`: `%`, `_`
// (e `*`, che PostgREST legge come `%`) sono jolly, quindi "Yogurt 0%"
// troverebbe "Yogurt 0% fragola". Si disattivano i jolly e si ricontrolla.

export const modelloLetterale = (testo: string): string => testo.replace(/[\\%_]/g, "\\$&");

export function conStessoNome<T extends { nome: string }>(righe: T[], nome: string): T | null {
  const cercato = nome.toLowerCase();
  return righe.find((r) => r.nome.toLowerCase() === cercato) ?? null;
}
