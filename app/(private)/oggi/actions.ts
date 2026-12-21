"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";

// Azioni delle sezioni della home Oggi (obiettivi, diario, acqua). Solo il proprietario.

export type Esito = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const dataValida = (d: unknown): d is string => typeof d === "string" && DATA.test(d) && !Number.isNaN(Date.parse(d));
const testo = (s: unknown, min: number, max: number) => (typeof s === "string" && s.trim().length >= min && s.trim().length <= max ? s.trim() : null);

function fine(error: { message: string } | null, ...percorsi: string[]): Esito {
  if (error) return { error: /does not exist|relation/i.test(error.message) ? "Manca la migration 042 su Supabase." : error.message };
  for (const p of ["/oggi", ...percorsi]) revalidatePath(p);
  return {};
}

export async function salvaDiario(data: string, umore: number, nota: string | null): Promise<Esito> {
  await requireWriter();
  if (!dataValida(data) || !Number.isInteger(umore) || umore < 1 || umore > 5) return { error: "Richiesta non valida." };
  const n = typeof nota === "string" ? nota.trim().slice(0, 2000) : "";
  const { error } = await createAdminClient()
    .from("diario")
    .upsert({ data, umore, nota: n || null, aggiornato_il: new Date().toISOString() }, { onConflict: "data" });
  return fine(error, "/oggi/diario");
}

export async function eliminaDiario(data: string): Promise<Esito> {
  await requireWriter();
  if (!dataValida(data)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("diario").delete().eq("data", data);
  return fine(error, "/oggi/diario");
}

export async function impostaAcqua(data: string, ml: number): Promise<Esito> {
  await requireWriter();
  if (!dataValida(data) || !Number.isInteger(ml) || ml < 0 || ml > 10000) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("acqua_giorni").upsert({ data, ml, aggiornato_il: new Date().toISOString() }, { onConflict: "data" });
  return fine(error, "/oggi/salute");
}

export type DatiObiettivo = { nome: string; tipo: "tappe" | "risparmio"; target: number | null; scadenza: string | null; tappe: string[] };

export async function creaObiettivo(d: DatiObiettivo): Promise<Esito> {
  await requireWriter();
  const nome = testo(d?.nome, 1, 80);
  if (!nome) return { error: "Scrivi il nome dell'obiettivo." };
  if (d.tipo !== "tappe" && d.tipo !== "risparmio") return { error: "Tipo non valido." };
  if (d.tipo === "risparmio" && !(typeof d.target === "number" && d.target > 0 && d.target <= 10_000_000)) return { error: "Scrivi la cifra da raggiungere." };
  if (d.scadenza !== null && !dataValida(d.scadenza)) return { error: "Data non valida." };
  const tappe = (Array.isArray(d.tappe) ? d.tappe : []).map((t) => testo(t, 1, 120)).filter((t): t is string => !!t).slice(0, 20);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("obiettivi")
    .insert({ nome, tipo: d.tipo, target: d.tipo === "risparmio" ? d.target : null, scadenza: d.scadenza })
    .select("id")
    .single();
  if (error) return fine(error);
  if (tappe.length) {
    const r = await admin.from("obiettivi_tappe").insert(tappe.map((t, i) => ({ obiettivo_id: data.id, testo: t, ordine: i })));
    if (r.error) return fine(r.error);
  }
  return fine(null, "/oggi/obiettivi");
}

export async function aggiungiTappa(obiettivoId: string, t: string): Promise<Esito> {
  await requireWriter();
  const s = testo(t, 1, 120);
  if (!UUID.test(obiettivoId) || !s) return { error: "Scrivi la tappa." };
  const { error } = await createAdminClient().from("obiettivi_tappe").insert({ obiettivo_id: obiettivoId, testo: s, ordine: Date.now() % 2_000_000_000 });
  return fine(error, "/oggi/obiettivi");
}

export async function segnaTappa(id: string, fatta: boolean): Promise<Esito> {
  await requireWriter();
  if (!UUID.test(id) || typeof fatta !== "boolean") return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("obiettivi_tappe").update({ fatta }).eq("id", id);
  return fine(error, "/oggi/obiettivi");
}

export async function aggiornaAccumulato(id: string, accumulato: number): Promise<Esito> {
  await requireWriter();
  if (!UUID.test(id) || !Number.isFinite(accumulato) || accumulato < 0 || accumulato > 10_000_000) return { error: "Importo non valido." };
  const { error } = await createAdminClient().from("obiettivi").update({ accumulato: Math.round(accumulato * 100) / 100 }).eq("id", id);
  return fine(error, "/oggi/obiettivi");
}

export async function completaObiettivo(id: string, completato: boolean, oggi: string): Promise<Esito> {
  await requireWriter();
  if (!UUID.test(id) || !dataValida(oggi)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("obiettivi").update({ completato_il: completato ? oggi : null }).eq("id", id);
  return fine(error, "/oggi/obiettivi");
}

export async function eliminaObiettivo(id: string): Promise<Esito> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("obiettivi").delete().eq("id", id);
  return fine(error, "/oggi/obiettivi");
}
