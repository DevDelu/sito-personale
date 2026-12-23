import type { Alimento, ComposizioneItem, TipoPasto } from "./types";

export const round1 = (n: number): number => Math.round(n * 10) / 10;

// La riga di `pasti` con la fotografia di kcal e macro al momento
// dell'inserimento: stessa regola per il pasto singolo e per il template.
export function rigaPasto(
  alimento: Alimento,
  input: { data: string; tipoPasto: TipoPasto; momento?: string | null; quantitaG: number; note?: string | null }
) {
  const fattore = input.quantitaG / 100;
  return {
    data: input.data,
    tipo_pasto: input.tipoPasto,
    ...(input.momento ? { momento: input.momento } : {}),
    alimento_id: alimento.id,
    alimento_nome: alimento.nome,
    quantita_g: input.quantitaG,
    kcal: round1(alimento.kcal_100g * fattore),
    proteine_g: round1(alimento.proteine_100g * fattore),
    carboidrati_g: round1(alimento.carboidrati_100g * fattore),
    grassi_g: round1(alimento.grassi_100g * fattore),
    note: input.note || null,
  };
}

// Tutte le righe di un template, o un errore prima di scrivere qualsiasi cosa:
// con un inserimento unico il pasto non resta mai salvato a metà.
export function righeDaTemplate(
  composizione: ComposizioneItem[],
  alimenti: Alimento[],
  input: { data: string; tipoPasto: TipoPasto; momento?: string | null },
  adesso = Date.now()
) {
  const perId = new Map(alimenti.map((a) => [a.id, a]));
  // In un insert unico il database darebbe a tutte la stessa ora: un
  // millisecondo a testa tiene l'ordine del template negli elenchi.
  return composizione.map((voce, i) => {
    const alimento = perId.get(voce.alimento_id);
    if (!alimento) throw new Error("Alimento non trovato.");
    return {
      ...rigaPasto(alimento, { ...input, quantitaG: voce.quantita_g }),
      created_at: new Date(adesso + i).toISOString(),
    };
  });
}
