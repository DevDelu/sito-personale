// Bozze proposte dall'assistente: cosa il modello può chiudere (solo annullare)
// e quale proposta sostituisce una correzione.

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

// Il modello può solo ANNULLARE: si salva soltanto col tocco di Lorenzo su
// Conferma (card o bottone Telegram). Prima un "sì" o un "ok" letto come
// conferma salvava tutte le proposte a schermo, comprese quelle che Lorenzo
// stava correggendo: la stessa spesa finiva registrata più volte.
export function bozzeDaChiudere<T extends { id: string }>(
  inAttesa: T[],
  azione: "conferma" | "annulla",
  canale: "telegram" | "voce" | undefined,
  viste: string[]
): T[] {
  if (azione !== "annulla") return [];
  // Su Telegram le bozze sono messaggi in chat; in voce solo quelle a schermo.
  if (canale !== "voce") return inAttesa;
  const ammesse = new Set(viste);
  return inAttesa.filter((b) => ammesse.has(b.id));
}

export const NOTA_SOLO_PULSANTE =
  "Non è stato salvato niente: si salva solo quando Lorenzo tocca Conferma sulla proposta. Diglielo in una frase, senza proporre di nuovo il movimento.";

// Spesa ed entrata sono la stessa card: una correzione può cambiare il tipo.
export function gruppoBozza(tipo: string): "movimento" | "pasto" | "evento" | "altro" {
  if (tipo === "spesa" || tipo === "entrata" || tipo === "deposito") return "movimento";
  return tipo === "pasto" || tipo === "evento" ? tipo : "altro";
}

// Quando Lorenzo corregge una proposta, la nuova prende il posto della più
// recente dello stesso genere ancora in attesa (e, in voce, a schermo), che
// viene annullata: così resta una sola card da confermare.
export function bozzaDaSostituire<T extends { id: string; tipo: string; created_at: string }>(
  inAttesa: T[],
  tipoNuovo: string,
  canale: "telegram" | "voce" | undefined,
  viste: string[],
  idNuovo: string
): T | null {
  const ammesse = new Set(viste);
  const candidate = inAttesa
    .filter((b) => b.id !== idNuovo && gruppoBozza(b.tipo) === gruppoBozza(tipoNuovo))
    .filter((b) => canale !== "voce" || ammesse.has(b.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  return candidate.at(-1) ?? null;
}

// Cosa dire al modello quando non c'è niente da chiudere. "Ripeti il
// movimento" vale solo se resta una proposta mai vista: se invece è già stata
// chiusa (risposta persa dopo il salvataggio, bottone) ripeterlo lo duplica.
export function esitoSenzaBozze(giaGestite: string[], restanoNonViste: boolean) {
  if (giaGestite.length) {
    return {
      gia_gestite: giaGestite,
      nota: "Queste proposte erano già state chiuse prima: di' a Lorenzo il loro stato e non fargli ripetere quei movimenti.",
    };
  }
  if (restanoNonViste) {
    return {
      nessun_movimento_salvato: true,
      nota: "Non è stato salvato niente: la proposta non è sullo schermo di Lorenzo. Diglielo chiaramente e chiedigli di ripetere il movimento.",
    };
  }
  return {
    nessuna_bozza_in_attesa: true,
    nota: "Non ci sono proposte recenti in attesa, ma il movimento potrebbe essere già registrato: non dire che non è salvato e non proporlo di nuovo senza aver prima controllato con cerca_movimenti. Se la proposta è ancora sullo schermo, Lorenzo può usare i suoi bottoni.",
  };
}
