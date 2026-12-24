import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Busta, TipoBusta } from "./tipi";
import { validaBusta } from "./valida";

export async function getBuste(): Promise<{ buste: Busta[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("buste_paga").select("dati").order("mese");
  if (error) {
    if (/buste_paga|does not exist|relation/i.test(error.message)) return { buste: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { buste: (data ?? []).map((r) => validaBusta(r.dati)).filter((b) => b !== null), mancaTabella: false };
}

export async function salvaBuste(buste: Busta[]): Promise<void> {
  const adesso = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("buste_paga")
    .upsert(buste.map((b) => ({ mese: b.mese, tipo: b.tipo, dati: b, aggiornata_il: adesso })), { onConflict: "mese,tipo" });
  if (error) throw new Error(error.message);
}

export async function togliBusta(mese: string, tipo: TipoBusta): Promise<void> {
  const { error } = await createAdminClient().from("buste_paga").delete().eq("mese", mese).eq("tipo", tipo);
  if (error) throw new Error(error.message);
}
