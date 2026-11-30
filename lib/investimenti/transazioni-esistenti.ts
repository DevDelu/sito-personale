import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DatiTransazione } from "./doppioni";

const PAGINA = 1000; // limite di righe per risposta di PostgREST

// Le transazioni già salvate tra la prima e l'ultima data delle righe date.
export async function transazioniEsistenti(righe: { data: string }[]): Promise<DatiTransazione[]> {
  const date = righe.map((r) => r.data).sort();
  if (date.length === 0) return [];
  const admin = createAdminClient();
  const tutte: DatiTransazione[] = [];
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await admin
      .from("transazioni")
      .select("asset_id, tipo, quantita, prezzo_unitario, data")
      .gte("data", date[0])
      .lte("data", date[date.length - 1])
      .order("id")
      .range(da, da + PAGINA - 1);
    if (error) throw new Error(error.message);
    tutte.push(...((data ?? []) as DatiTransazione[]));
    if ((data?.length ?? 0) < PAGINA) return tutte;
  }
}
