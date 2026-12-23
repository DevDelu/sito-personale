import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Categoria, Deposito, Movimento, Spesa } from "@/lib/types";
import { aggiungiMesi, type CorrezioneRicorrente, type SpesaGrezza } from "./ricorrenti";
import type { MovimentoPerAttesi, PagamentoAtteso } from "./attesi";
import { FONTI_NON_IMPORT } from "./ultimo-import";
import { leggiAPagine } from "./pagine";

export async function getCategorie(): Promise<Categoria[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("categorie")
    .select("id, nome, colore, tipo")
    .order("nome");
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Filtrata lato server per data (non si scarica mai tutto lo storico): il
// selettore periodo/range nella Overview aggiorna l'URL, che rifà girare
// questa query con `from`/`to` nuovi.
export async function getOverviewData(
  from: string,
  to: string
): Promise<{
  spese: Spesa[];
  categorie: Categoria[];
  depositi: Deposito[];
}> {
  const admin = createAdminClient();

  // A pagine: su un periodo lungo oltre 1000 righe i totali sarebbero parziali.
  // `id` rende univoco l'ordinamento tra movimenti dello stesso giorno.
  const righeDi = (vista: "spese_con_categoria" | "depositi_con_categoria") =>
    admin
      .from(vista)
      .select("*")
      .gte("data", from)
      .lte("data", to)
      .order("data", { ascending: false });

  const [spese, categorieRes, depositi] = await Promise.all([
    leggiAPagine((da, a) => righeDi("spese_con_categoria").order("id", { ascending: true }).range(da, a)),
    admin.from("categorie").select("id, nome, colore, tipo").order("nome"),
    leggiAPagine((da, a) => righeDi("depositi_con_categoria").order("id", { ascending: true }).range(da, a)),
  ]);

  if (categorieRes.error) throw new Error(categorieRes.error.message);

  return {
    spese: spese.map((r) => ({ ...r, importo: Number(r.importo) })),
    categorie: categorieRes.data ?? [],
    depositi: depositi.map((r) => ({ ...r, importo: Number(r.importo) })),
  };
}

// Ultimi 25 mesi (servono 3 addebiti annuali) di spese (solo titolo, importo, data) per il rilevamento delle
// ricorrenti, indipendente dal periodo scelto nella Overview. Paginata:
// PostgREST restituisce al massimo 1000 righe per richiesta.
export async function getSpesePerRicorrenti(oggiIso: string): Promise<SpesaGrezza[]> {
  const admin = createAdminClient();
  const da = aggiungiMesi(oggiIso, -25);
  const PAGINA = 1000;
  const righe: SpesaGrezza[] = [];
  for (let from = 0; ; from += PAGINA) {
    const { data, error } = await admin
      .from("spese_con_categoria")
      .select("titolo, importo, data")
      .gte("data", da)
      .lte("data", oggiIso)
      .order("data", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGINA - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) righe.push({ titolo: r.titolo, importo: Number(r.importo), data: r.data });
    if (!data || data.length < PAGINA) break;
  }
  return righe;
}

// Somme di un periodo (per il confronto col periodo precedente): scarica solo
// l'importo, paginato per il limite di 1000 righe di PostgREST.
export async function getTotaliPeriodo(from: string, to: string): Promise<{ entrate: number; uscite: number }> {
  const admin = createAdminClient();
  const PAGINA = 1000;
  async function somma(vista: "spese_con_categoria" | "depositi_con_categoria"): Promise<number> {
    let totale = 0;
    for (let da = 0; ; da += PAGINA) {
      const { data, error } = await admin
        .from(vista)
        .select("importo")
        .gte("data", from)
        .lte("data", to)
        .order("id", { ascending: true })
        .range(da, da + PAGINA - 1);
      if (error) throw new Error(error.message);
      for (const r of data ?? []) totale += Number(r.importo);
      if (!data || data.length < PAGINA) break;
    }
    return totale;
  }
  const [uscite, entrate] = await Promise.all([somma("spese_con_categoria"), somma("depositi_con_categoria")]);
  return { entrate, uscite };
}

export type MovimentiFiltri = {
  search?: string;
  categoria?: string;
  tipo?: "spesa" | "entrata";
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
};

export async function getMovimenti(
  filtri: MovimentiFiltri
): Promise<{ rows: Movimento[]; total: number }> {
  const admin = createAdminClient();
  const offset = (filtri.page - 1) * filtri.pageSize;

  let query = admin
    .from("movimenti_con_categoria")
    .select("*", { count: "exact" })
    .order("data", { ascending: false })
    // Spareggio: con date uguali, senza, le pagine ripetono e saltano righe.
    .order("id", { ascending: false })
    .range(offset, offset + filtri.pageSize - 1);

  if (filtri.search) {
    const term = filtri.search.replace(/[%,]/g, "");
    query = query.or(`titolo.ilike.%${term}%,descrizione.ilike.%${term}%`);
  }
  if (filtri.categoria) query = query.eq("categoria_nome", filtri.categoria);
  if (filtri.tipo) query = query.eq("tipo", filtri.tipo);
  if (filtri.from) query = query.gte("data", filtri.from);
  if (filtri.to) query = query.lte("data", filtri.to);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);

  return {
    rows: (data ?? []).map((r) => ({ ...r, importo: Number(r.importo) })),
    total: count ?? 0,
  };
}

// Data di inserimento (created_at) della spesa importata più di recente, o
// null se non ce ne sono. Esclude le spese scritte a mano o dall'assistente.
export async function getUltimoInserimentoImport(): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("spese")
    .select("created_at")
    .not("fonte", "in", `(${FONTI_NON_IMPORT.join(",")})`)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  return data?.[0]?.created_at ?? null;
}

// Correzioni alle uscite ricorrenti (migration 047). Senza la tabella si vedono
// comunque quelle trovate, ma non si possono modificare.
export async function getCorrezioniRicorrenti(): Promise<{ correzioni: CorrezioneRicorrente[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient()
    .from("ricorrenti_correzioni")
    .select("*");
  if (error) {
    if (/ricorrenti_correzioni|does not exist|relation/i.test(error.message)) return { correzioni: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return {
    correzioni: (data ?? []).map((r) => ({ ...r, importo: r.importo === null ? null : Number(r.importo), aggiunta: r.aggiunta ?? false, unita_a: r.unita_a ?? null }) as CorrezioneRicorrente),
    mancaTabella: false,
  };
}

// Bollette e abbonamenti attesi (/spese/attesi, migration 040). Se la tabella
// non c'è ancora la pagina lo dice invece di rompersi.
export async function getPagamentiAttesi(): Promise<{ attesi: PagamentoAtteso[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient()
    .from("pagamenti_attesi")
    .select("id, nome, contiene, importo, tolleranza_pct, cadenza, prima_scadenza, attivo")
    .order("nome");
  if (error) {
    if (/pagamenti_attesi|does not exist|relation/i.test(error.message)) return { attesi: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return {
    attesi: (data ?? []).map((r) => ({ ...r, importo: Number(r.importo) }) as PagamentoAtteso),
    mancaTabella: false,
  };
}

// Uscite degli ultimi 14 mesi con titolo e descrizione, per riconoscere i pagamenti attesi.
export async function getUscitePerAttesi(oggiIso: string): Promise<MovimentoPerAttesi[]> {
  const admin = createAdminClient();
  const da = aggiungiMesi(oggiIso, -14);
  const PAGINA = 1000;
  const righe: MovimentoPerAttesi[] = [];
  for (let from = 0; ; from += PAGINA) {
    const { data, error } = await admin
      .from("spese")
      .select("id, titolo, descrizione, importo, data")
      .gte("data", da)
      .lte("data", aggiungiMesi(oggiIso, 1))
      .order("data", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGINA - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) righe.push({ id: r.id, titolo: r.titolo, descrizione: r.descrizione, importo: Number(r.importo), data: r.data });
    if (!data || data.length < PAGINA) break;
  }
  return righe;
}

// Budget mensile delle uscite (migration 041). null se non impostato o tabella assente.
export async function getBudgetMensile(): Promise<{ importo: number | null; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("budget_spese").select("importo").eq("id", 1).maybeSingle();
  if (error) {
    if (/budget_spese|does not exist|relation/i.test(error.message)) return { importo: null, mancaTabella: true };
    throw new Error(error.message);
  }
  return { importo: data ? Number(data.importo) : null, mancaTabella: false };
}
