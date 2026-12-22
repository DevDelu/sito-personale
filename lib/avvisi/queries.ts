import "server-only";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAutorizzato } from "@/lib/cron/auth";
import type { Compleanno } from "./compleanni";
import { IMPOSTAZIONI_BASE, type ImpostazioniAvvisi } from "./tipi";

const mancante = (m: string) => /compleanni|avvisi_|does not exist|relation|schema cache/i.test(m);

export async function getImpostazioniAvvisi(): Promise<{ impostazioni: ImpostazioniAvvisi; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("avvisi_impostazioni").select("*").eq("id", 1).maybeSingle();
  if (error) {
    if (mancante(error.message)) return { impostazioni: IMPOSTAZIONI_BASE, mancaTabella: true };
    throw new Error(error.message);
  }
  if (!data) return { impostazioni: IMPOSTAZIONI_BASE, mancaTabella: false };
  return { impostazioni: { ...IMPOSTAZIONI_BASE, ...data, soglia_pct: Number(data.soglia_pct) }, mancaTabella: false };
}

export async function getCompleanni(): Promise<{ compleanni: Compleanno[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("compleanni").select("id, nome, giorno, mese, anno").order("nome");
  if (error) {
    if (mancante(error.message)) return { compleanni: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { compleanni: data ?? [], mancaTabella: false };
}

// Prenota un avviso: true solo la prima volta che si vede quella chiave.
export async function prenotaAvviso(chiave: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("avvisi_inviati")
    .upsert({ chiave }, { onConflict: "chiave", ignoreDuplicates: true })
    .select("chiave");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

// Se l'invio non è riuscito la chiave si libera, così può riprovarci il giro dopo.
export async function liberaAvviso(chiave: string): Promise<void> {
  await createAdminClient().from("avvisi_inviati").delete().eq("chiave", chiave);
}

// La chiamata arriva da Supabase (pg_cron) con la chiave generata nel database
// (avvisi_chiave, migration 044). Vale anche CRON_SECRET, per le prove a mano.
// Il formato si controlla prima: una richiesta a caso non arriva al database.
export async function rifiutaSeNonAvvisi(request: Request): Promise<Response | null> {
  const no = () => Response.json({ error: "Non autorizzato." }, { status: 401 });
  const header = request.headers.get("authorization");
  if (cronAutorizzato(header, process.env.CRON_SECRET)) return null;
  const ricevuta = /^Bearer ([0-9a-f]{64})$/.exec(header ?? "")?.[1];
  if (!ricevuta) return no();
  const { data, error } = await createAdminClient().from("avvisi_chiave").select("chiave").eq("id", 1).maybeSingle();
  if (error || !data?.chiave || data.chiave.length !== 64) return no();
  return timingSafeEqual(Buffer.from(ricevuta), Buffer.from(data.chiave)) ? null : no();
}
