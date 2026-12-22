// Radar conta tutto in euro: un titolo quotato in un'altra valuta (es. NVDA al
// NASDAQ, in dollari) si converte prima di salvare il prezzo. Logica pura, testata.

export type Quota = { prezzo: number; data: string };

// Yahoo quota Londra in pence ("GBp"): un centesimo di sterlina.
export function valutaYahoo(currency: unknown): { codice: string; divisore: number } {
  if (typeof currency !== "string" || !/^[A-Za-z]{3}$/.test(currency)) throw new Error("valuta sconosciuta");
  if (currency === "GBp" || currency === "GBX") return { codice: "GBP", divisore: 100 };
  return { codice: currency.toUpperCase(), divisore: 1 };
}

// "EURUSD=X" = quanti dollari vale un euro.
export const simboloCambio = (codice: string) => `EUR${codice}=X`;

export function inEuro(prezzo: number, perEuro: number, divisore = 1): number {
  if (!(perEuro > 0)) throw new Error("cambio non valido");
  return Math.round((prezzo / divisore / perEuro) * 1e6) / 1e6;
}

// Ogni giorno col suo cambio; se quel giorno manca vale l'ultimo prima.
export function storicoInEuro(quote: Quota[], cambi: Quota[], divisore = 1): Quota[] {
  const ordinati = [...cambi].sort((a, b) => a.data.localeCompare(b.data));
  if (!ordinati.length) throw new Error("storico del cambio mancante");
  return quote.map((q) => {
    let cambio = ordinati[0];
    for (const c of ordinati) {
      if (c.data > q.data) break;
      cambio = c;
    }
    return { data: q.data, prezzo: inEuro(q.prezzo, cambio.prezzo, divisore) };
  });
}
