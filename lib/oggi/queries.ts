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

// Migration 051.
export async function getCreatinaTraDate(da: string, a: string): Promise<{ giorni: { data: string; grammi: number }[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("creatina_giorni").select("data, grammi").gte("data", da).lte("data", a).order("data");
  if (error) {
    if (manca(error.message, "creatina_giorni")) return { giorni: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { giorni: data ?? [], mancaTabella: false };
}

// Migration 053. Le righe annullate (quantita 0) restano fuori.
export async function getIntegratoriTraDate(
  da: string,
  a: string
): Promise<{ giorni: { data: string; integratore: string; quantita: number }[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient()
    .from("integratori_giorni")
    .select("data, integratore, quantita")
    .gt("quantita", 0)
    .gte("data", da)
    .lte("data", a)
    .order("data");
  if (error) {
    if (manca(error.message, "integratori_giorni")) return { giorni: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return { giorni: data ?? [], mancaTabella: false };
}
