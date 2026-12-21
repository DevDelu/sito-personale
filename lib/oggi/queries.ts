import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Obiettivo, VoceDiario } from "./vita";

// Letture delle sezioni della home Oggi (migration 042). Se la tabella manca,
// la pagina lo dice invece di rompersi.
const manca = (msg: string, tabella: string) => new RegExp(`${tabella}|does not exist|relation`, "i").test(msg);

export async function getObiettivi(): Promise<{ obiettivi: Obiettivo[]; mancaTabella: boolean }> {
  const admin = createAdminClient();
  const [o, t] = await Promise.all([
    admin.from("obiettivi").select("id, nome, tipo, target, accumulato, scadenza, completato_il").order("ordine").order("created_at"),
    admin.from("obiettivi_tappe").select("id, obiettivo_id, testo, fatta").order("ordine").order("created_at"),
  ]);
  if (o.error) {
    if (manca(o.error.message, "obiettivi")) return { obiettivi: [], mancaTabella: true };
    throw new Error(o.error.message);
  }
  if (t.error) throw new Error(t.error.message);
  return {
    obiettivi: (o.data ?? []).map((r) => ({
      id: r.id,
      nome: r.nome,
      tipo: r.tipo,
      target: r.target === null ? null : Number(r.target),
      accumulato: Number(r.accumulato),
      scadenza: r.scadenza,
      completato_il: r.completato_il,
      tappe: (t.data ?? []).filter((x) => x.obiettivo_id === r.id).map((x) => ({ id: x.id, testo: x.testo, fatta: x.fatta })),
    })),
    mancaTabella: false,
  };
}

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
