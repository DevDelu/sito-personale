import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCoinGeckoPrices, fetchYahooHistory, fetchYahooPrice } from "@/lib/investimenti/price-providers";
import { getPosizioniCorrenti } from "@/lib/investimenti/queries";

export type EsitoAggiornamentoPrezzi = {
  aggiornati: { asset_id: string; prezzo: number; data: string; fonte: string }[];
  errori: { asset_id: string; messaggio: string }[];
  snapshot: { data: string; valore_totale: number } | null;
};

// Titolo appena aggiunto: senza prezzi vicino al primo acquisto l'andamento
// partirebbe da oggi, quindi si scarica una volta lo storico. Un errore qui non
// ferma il prezzo di oggi.
async function completaStorico(admin: ReturnType<typeof createAdminClient>, assetId: string, simbolo: string) {
  try {
    const { data: prima } = await admin
      .from("transazioni")
      .select("data")
      .eq("asset_id", assetId)
      .order("data")
      .limit(1)
      .maybeSingle();
    if (!prima) return;
    const entro = new Date(Date.parse(`${prima.data}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
    const { data: vicini, error } = await admin
      .from("prezzi_storico")
      .select("data")
      .eq("asset_id", assetId)
      .lte("data", entro)
      .limit(1);
    if (error || vicini?.length) return;
    const quote = await fetchYahooHistory(simbolo, prima.data);
    const { error: scrittura } = await admin
      .from("prezzi_storico")
      .upsert(quote.map((q) => ({ asset_id: assetId, data: q.data, prezzo: q.prezzo, fonte: "yahoo" })), { onConflict: "asset_id,data" });
    if (scrittura) throw new Error(scrittura.message);
  } catch (e) {
    console.error(`Investimenti: storico di ${simbolo} non scaricato.`, (e as Error).message);
  }
}

// Aggiorna prezzi_storico per gli asset con una fonte prezzi collegata, poi
// scrive uno snapshot del valore totale del portafoglio. Va avanti asset per
// asset: un fallimento su un simbolo non blocca gli altri. Usata dal cron
// giornaliero e dall'aggiornamento all'apertura di /investimenti (il piano
// Hobby di Vercel permette un solo cron al giorno, troppo poco da solo).
export async function aggiornaPrezzi(): Promise<EsitoAggiornamentoPrezzi> {
  const admin = createAdminClient();
  const { data: assets, error } = await admin
    .from("assets")
    .select("id, price_symbol, coingecko_id");
  if (error) throw new Error(error.message);

  const aggiornati: EsitoAggiornamentoPrezzi["aggiornati"] = [];
  const errori: EsitoAggiornamentoPrezzi["errori"] = [];

  // Tutte le cripto in una sola richiesta (vedi fetchCoinGeckoPrices). Non si
  // attende qui: se CoinGecko è lento, i prezzi Yahoo si salvano lo stesso.
  const idsCripto = (assets ?? []).flatMap((a) => (a.coingecko_id ? [a.coingecko_id as string] : []));
  const richiestaCripto = fetchCoinGeckoPrices(idsCripto).then(
    (prezzi) => ({ prezzi, errore: null }),
    (e: Error) => ({ prezzi: null, errore: e.message })
  );

  await Promise.all(
    (assets ?? []).map(async (asset) => {
      try {
        let quote: { prezzo: number; data: string } | null = null;
        let fonte: "yahoo" | "coingecko" | null = null;

        if (asset.coingecko_id) {
          // Se CoinGecko non risponde non si ripiega su un'altra fonte (valuta diversa = prezzo sbagliato):
          // resta l'ultimo prezzo salvato e l'errore viene segnalato.
          const { prezzi, errore } = await richiestaCripto;
          if (!prezzi) throw new Error(`${errore} per ${asset.coingecko_id}`);
          quote = prezzi.get(asset.coingecko_id) ?? null;
          if (!quote) throw new Error(`CoinGecko: risposta senza prezzo valido per ${asset.coingecko_id}`);
          fonte = "coingecko";
        } else if (asset.price_symbol) {
          await completaStorico(admin, asset.id, asset.price_symbol);
          quote = await fetchYahooPrice(asset.price_symbol);
          fonte = "yahoo";
        }

        if (!quote || !fonte) return; // nessuna fonte prezzi collegata per questo asset

        const { error: upsertError } = await admin
          .from("prezzi_storico")
          .upsert(
            { asset_id: asset.id, data: quote.data, prezzo: quote.prezzo, fonte },
            { onConflict: "asset_id,data" }
          );
        if (upsertError) throw new Error(upsertError.message);

        aggiornati.push({ asset_id: asset.id, prezzo: quote.prezzo, data: quote.data, fonte });
      } catch (e) {
        errori.push({ asset_id: asset.id, messaggio: (e as Error).message });
      }
    })
  );

  let snapshot: EsitoAggiornamentoPrezzi["snapshot"] = null;
  try {
    const posizioni = await getPosizioniCorrenti();
    const valoreTotale = posizioni.reduce((s, p) => s + (p.valoreAttuale ?? 0), 0);
    const oggi = new Date().toISOString().slice(0, 10);
    const { error: snapshotError } = await admin
      .from("portfolio_snapshot")
      .upsert({ data: oggi, valore_totale: valoreTotale }, { onConflict: "data" });
    if (snapshotError) throw new Error(snapshotError.message);
    snapshot = { data: oggi, valore_totale: valoreTotale };
  } catch (e) {
    errori.push({ asset_id: "snapshot", messaggio: (e as Error).message });
  }

  return { aggiornati, errori, snapshot };
}
