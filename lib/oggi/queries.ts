import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { VoceDiario } from "./vita";

// Letture delle sezioni della home Oggi (migration 042). Se la tabella manca,
// la pagina lo dice invece di rompersi.
const manca = (msg: string, tabella: string) => new RegExp(`${tabella}|does not exist|relation`, "i").test(msg);

export async function getDiario(da: string, a: string): Promise<{ voci: VoceDiario[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("diario").select("data, umore, nota").gte("data", da).lte("data", a).order("data");
  if (error) {
    if (manca(error.message, "diario")) return { voci: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { voci: data ?? [], mancaTabella: false };
}

export async function getAcquaTraDate(da: string, a: string): Promise<{ giorni: { data: string; ml: number }[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("acqua_giorni").select("data, ml").gte("data", da).lte("data", a).order("data");
  if (error) {
    if (manca(error.message, "acqua_giorni")) return { giorni: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { giorni: data ?? [], mancaTabella: false };
}

// Date con almeno un'uscita, per le giornate senza spese.
export async function dateConUscite(da: string, a: string): Promise<string[]> {
  const { data, error } = await createAdminClient().from("spese").select("data").gte("data", da).lte("data", a).limit(5000);
  if (error) throw new Error(error.message);
  return [...new Set((data ?? []).map((r) => r.data as string))];
}
