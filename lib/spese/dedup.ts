import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ImportRow } from "@/lib/parsers/import-excel";

export type PreviewRow = ImportRow & { duplicato: boolean; presenti: number; chiave: string };

function dedupKey(r: { data: string; importo: number; titolo: string | null; fonte: string }): string {
  return `${r.data}|${r.importo.toFixed(2)}|${(r.titolo ?? "").trim().toLowerCase()}|${r.fonte}`;
}

const PAGINA = 1000;

// Supabase restituisce al massimo 1000 righe per richiesta: senza pagine, su un
// intervallo lungo parte dei doppioni non verrebbe riconosciuta.
async function leggiTutte(tabella: "spese" | "depositi", min: string, max: string) {
  const admin = createAdminClient();
  const righe: { data: string; importo: number | string; titolo: string | null; fonte: string }[] = [];
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await admin
      .from(tabella)
      .select("data, importo, titolo, fonte")
      .gte("data", min)
      .lte("data", max)
      .order("id")
      .range(da, da + PAGINA - 1);
    if (error) throw new Error(error.message);
    righe.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGINA) return righe;
  }
}

function conta(righe: Awaited<ReturnType<typeof leggiTutte>>) {
  const conteggi = new Map<string, number>();
  for (const r of righe) {
    const chiave = dedupKey({ ...r, importo: Number(r.importo) });
    conteggi.set(chiave, (conteggi.get(chiave) ?? 0) + 1);
  }
  return conteggi;
}

// Chiave composita (data, importo, titolo, fonte): confronta le righe del
// file con quelle già presenti in spese/depositi, leggendo in blocco il
// range di date del file invece di una query per riga. Restituisce le righe
// nello stesso ordine, con quante ce ne sono già per quella chiave.
export async function flagDuplicates<T extends ImportRow>(righe: T[]): Promise<(T & PreviewRow)[]> {
  if (righe.length === 0) return [];

  const dates = righe.map((r) => r.data).sort();
  const min = dates[0];
  const max = dates[dates.length - 1];

  const [spese, depositi] = await Promise.all([
    leggiTutte("spese", min, max),
    leggiTutte("depositi", min, max),
  ]);
  const conteggiSpese = conta(spese);
  const conteggiDepositi = conta(depositi);

  return righe.map((r) => {
    const presenti = (r.tipo === "spesa" ? conteggiSpese : conteggiDepositi).get(dedupKey(r)) ?? 0;
    return { ...r, duplicato: presenti > 0, presenti, chiave: `${r.tipo}|${dedupKey(r)}` };
  });
}
