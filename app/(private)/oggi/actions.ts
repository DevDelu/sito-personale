"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";
import { integratoreValido } from "@/lib/oggi/vita";

// Azioni delle sezioni della home Oggi (diario, acqua, creatina, integratori). Solo il proprietario.

export type Esito = { error?: string };

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const dataValida = (d: unknown): d is string => typeof d === "string" && DATA.test(d) && !Number.isNaN(Date.parse(d));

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

export async function impostaCreatina(data: string, grammi: number): Promise<Esito> {
  await requireWriter();
  if (!dataValida(data) || !Number.isInteger(grammi) || grammi < 0 || grammi > 20) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("creatina_giorni").upsert({ data, grammi, aggiornato_il: new Date().toISOString() }, { onConflict: "data" });
  if (error && /creatina_giorni|does not exist|relation/i.test(error.message)) return { error: "Manca la migration 051 su Supabase." };
  return fine(error, "/oggi/salute");
}

export async function impostaIntegratore(data: string, integratore: string, preso: boolean): Promise<Esito> {
  await requireWriter();
  if (!dataValida(data) || !integratoreValido(integratore)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient()
    .from("integratori_giorni")
    .upsert({ data, integratore, quantita: preso ? 1 : 0, aggiornato_il: new Date().toISOString() }, { onConflict: "data,integratore" });
  if (error && /integratori_giorni|does not exist|relation/i.test(error.message)) return { error: "Manca la migration 053 su Supabase." };
  return fine(error, "/oggi/salute");
}
