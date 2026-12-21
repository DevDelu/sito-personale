// Doppioni nell'import Fineco. Due eseguiti identici lo stesso giorno sono
// possibili, quindi si contano le occorrenze invece di segnare ogni riga
// uguale: N transazioni già salvate coprono al massimo N righe del file.

export type DatiTransazione = {
  asset_id: string;
  tipo: string;
  quantita: number | string;
  prezzo_unitario: number | string | null;
  data: string;
};

const numero = (v: number | string | null) => (v === null ? "-" : String(Math.round(Number(v) * 1e8) / 1e8));

export function chiaveTransazione(t: DatiTransazione): string {
  return [t.asset_id, t.data.slice(0, 10), t.tipo, numero(t.quantita), numero(t.prezzo_unitario)].join("|");
}

export function contaPerChiave(esistenti: DatiTransazione[]): Map<string, number> {
  const conta = new Map<string, number>();
  for (const t of esistenti) {
    const k = chiaveTransazione(t);
    conta.set(k, (conta.get(k) ?? 0) + 1);
  }
  return conta;
}

// Per l'anteprima: quali righe del file sono già salvate, e quante
// transazioni uguali c'erano in quel momento.
export function segnaDoppioni<T extends DatiTransazione>(righe: T[], esistenti: DatiTransazione[]) {
  const conta = contaPerChiave(esistenti);
  const usate = new Map<string, number>();
  return righe.map((r) => {
    const k = chiaveTransazione(r);
    const uguali = conta.get(k) ?? 0;
    const gia = usate.get(k) ?? 0;
    usate.set(k, gia + 1);
    return { ...r, doppione: gia < uguali, uguali_salvate: uguali };
  });
}

// Alla conferma: le transazioni uguali comparse dopo l'anteprima vengono da un
// primo invio riuscito (risposta persa, secondo tocco) e non si ripetono. Le
// righe già segnate come doppioni e scelte a mano passano comunque.
export function daInserire<T extends DatiTransazione & { uguali_salvate?: unknown }>(
  righe: T[],
  esistenti: DatiTransazione[]
): T[] {
  const conta = contaPerChiave(esistenti);
  const saltate = new Map<string, number>();
  return righe.filter((r) => {
    if (typeof r.uguali_salvate !== "number") return true;
    const k = chiaveTransazione(r);
    const nuove = (conta.get(k) ?? 0) - r.uguali_salvate;
    const gia = saltate.get(k) ?? 0;
    if (gia >= nuove) return true;
    saltate.set(k, gia + 1);
    return false;
  });
}
