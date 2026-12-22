import "server-only";
import { fetchConRetry } from "@/lib/investimenti/retry";
import { inEuro, simboloCambio, storicoInEuro, valutaYahoo } from "@/lib/investimenti/cambio";
import { leggiPrezziCoinGecko, urlPrezziCoinGecko } from "@/lib/investimenti/coingecko";

// Chiave "demo" gratuita di CoinGecko (facoltativa): alza il limite di richieste.
function headerCoinGecko(): HeadersInit {
  const key = process.env.COINGECKO_DEMO_API_KEY;
  return key ? { "x-cg-demo-api-key": key } : {};
}

export type PriceQuote = { prezzo: number; data: string };

// Endpoint chart non ufficiale di Yahoo Finance: gratuito, nessuna chiave,
// ma non documentato/garantito da Yahoo. Usato per gli ETF/ETC UCITS
// europei, non coperti dal piano free di Twelve Data (verificato a mano).
async function ultimoPrezzoYahoo(symbol: string): Promise<PriceQuote & { currency: unknown }> {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`,
    { headers: { "User-Agent": "Mozilla/5.0" } }
  );
  if (!res.ok) throw new Error(`Yahoo Finance: HTTP ${res.status} per ${symbol}`);

  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  const prezzo = meta?.regularMarketPrice;
  const timestamp = meta?.regularMarketTime;
  if (typeof prezzo !== "number" || typeof timestamp !== "number") {
    throw new Error(`Yahoo Finance: risposta senza prezzo valido per ${symbol}`);
  }

  return { prezzo, data: new Date(timestamp * 1000).toISOString().slice(0, 10), currency: meta.currency };
}

// Sempre in euro: se il titolo è quotato in un'altra valuta si converte al cambio
// di adesso. Senza cambio si lancia, mai un prezzo in dollari salvato come euro.
export async function fetchYahooPrice(symbol: string): Promise<PriceQuote> {
  const { prezzo, data, currency } = await ultimoPrezzoYahoo(symbol);
  const { codice, divisore } = valutaYahoo(currency);
  if (codice === "EUR") return { prezzo, data };
  const cambio = await ultimoPrezzoYahoo(simboloCambio(codice));
  return { prezzo: inEuro(prezzo, cambio.prezzo, divisore), data };
}

// Una sola richiesta per tutte le cripto: con N chiamate separate il limite di
// CoinGecko free (429) scatta molto prima. Restituisce solo gli id con un
// prezzo valido; se la richiesta fallisce del tutto lancia.
export async function fetchCoinGeckoPrices(ids: string[], vsCurrency = "eur"): Promise<Map<string, PriceQuote>> {
  const uniche = [...new Set(ids)];
  if (uniche.length === 0) return new Map();
  const res = await fetchConRetry(() => fetch(urlPrezziCoinGecko(uniche, vsCurrency), { headers: headerCoinGecko() }));
  if (!res.ok) throw new Error(`CoinGecko: HTTP ${res.status}`);
  return leggiPrezziCoinGecko(await res.json(), uniche, vsCurrency, new Date().toISOString().slice(0, 10));
}

// Backfill una tantum (non nel cron giornaliero): storico giornaliero da
// `fromDate` a oggi. Stesso endpoint chart non ufficiale di fetchYahooPrice,
// con period1/period2 invece di range. In euro, col cambio di ogni giorno.
export async function fetchYahooHistory(symbol: string, fromDate: string): Promise<PriceQuote[]> {
  const { quotes, currency } = await storicoYahoo(symbol, fromDate);
  const { codice, divisore } = valutaYahoo(currency);
  if (codice === "EUR") return quotes;
  // Dieci giorni di margine: il primo giorno può cadere dopo un festivo.
  const daCambio = new Date(Date.parse(`${fromDate}T00:00:00Z`) - 10 * 86_400_000).toISOString().slice(0, 10);
  const cambi = await storicoYahoo(simboloCambio(codice), daCambio);
  return storicoInEuro(quotes, cambi.quotes, divisore);
}

async function storicoYahoo(symbol: string, fromDate: string): Promise<{ quotes: PriceQuote[]; currency: unknown }> {
  const period1 = Math.floor(new Date(`${fromDate}T00:00:00Z`).getTime() / 1000);
  const period2 = Math.floor(Date.now() / 1000);
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&period1=${period1}&period2=${period2}`,
    { headers: { "User-Agent": "Mozilla/5.0" } }
  );
  if (!res.ok) throw new Error(`Yahoo Finance: HTTP ${res.status} per ${symbol}`);

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  const timestamps: unknown[] = result?.timestamp ?? [];
  const closes: unknown[] = result?.indicators?.quote?.[0]?.close ?? [];
  if (timestamps.length === 0) {
    throw new Error(`Yahoo Finance: nessuno storico disponibile per ${symbol}`);
  }

  const quotes: PriceQuote[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const close = closes[i];
    if (typeof ts !== "number" || typeof close !== "number") continue;
    quotes.push({ prezzo: close, data: new Date(ts * 1000).toISOString().slice(0, 10) });
  }
  return { quotes, currency: result?.meta?.currency };
}

// Backfill una tantum: storico giornaliero da `fromDate` a oggi. La risposta
// di CoinGecko può essere più granulare di un punto al giorno (oraria per
// range brevi): teniamo solo l'ultimo prezzo di ogni giorno.
export async function fetchCoinGeckoHistory(
  id: string,
  fromDate: string,
  vsCurrency = "eur"
): Promise<PriceQuote[]> {
  const from = Math.floor(new Date(`${fromDate}T00:00:00Z`).getTime() / 1000);
  const to = Math.floor(Date.now() / 1000);
  const res = await fetchConRetry(() =>
    fetch(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart/range?vs_currency=${vsCurrency}&from=${from}&to=${to}`,
      { headers: headerCoinGecko() }
    )
  );
  if (!res.ok) throw new Error(`CoinGecko: HTTP ${res.status} per ${id}`);

  const json = await res.json();
  const prices: unknown[] = json?.prices ?? [];

  const perGiorno = new Map<string, number>();
  for (const point of prices) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const [timestampMs, prezzo] = point;
    if (typeof timestampMs !== "number" || typeof prezzo !== "number") continue;
    const giorno = new Date(timestampMs).toISOString().slice(0, 10);
    perGiorno.set(giorno, prezzo); // sovrascrive: resta l'ultimo del giorno
  }

  return [...perGiorno.entries()].map(([data, prezzo]) => ({ prezzo, data }));
}
