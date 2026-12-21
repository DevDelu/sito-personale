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
