// Progetti riservati (es. cliente che consente solo Gemini): nessun dato va a
// un'AI, nemmeno a Groq. La route di rifinitura usa questa regola sul progetto
// letto dal database, non su quello che dice il browser.
export function inviabileAdAi(progetto: { riservato: boolean } | null): boolean {
  return !progetto?.riservato;
}

export const MESSAGGIO_RISERVATO = "Progetto riservato: nessun dato viene inviato a un'AI. Usa «Solo modello».";

// Difesa in più: se il testo da inviare cita il nome o il cliente di un
// progetto riservato, non parte comunque (es. progetto non selezionato ma
// contesto incollato a mano).
export function citaRiservati(testo: string, riservati: { nome: string; cliente: string | null }[]): boolean {
  const t = testo.toLowerCase();
  return riservati.some((p) =>
    [p.nome, p.cliente].some((v) => !!v && v.trim().length >= 3 && t.includes(v.trim().toLowerCase())),
  );
}
