// In voce "conferma" vale solo per quello che Lorenzo ha davanti: se una
// risposta si perde (rete, errore del modello) resta una bozza che non ha mai
// visto, e confermandole tutte il movimento si salverebbe due volte.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Gli id arrivano dal browser: si tengono solo quelli ben formati.
export function idBozzeValidi(grezzo: string): string[] {
  try {
    const dati: unknown = JSON.parse(grezzo);
    return Array.isArray(dati) ? dati.filter((v): v is string => typeof v === "string" && UUID.test(v)).slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function bozzeDaChiudere<T extends { id: string }>(
  inAttesa: T[],
  azione: "conferma" | "annulla",
  canale: "telegram" | "voce" | undefined,
  viste: string[]
): T[] {
  // Annullare non scrive movimenti; su Telegram le bozze sono messaggi in chat.
  if (azione === "annulla" || canale !== "voce") return inAttesa;
  const ammesse = new Set(viste);
  return inAttesa.filter((b) => ammesse.has(b.id));
}
