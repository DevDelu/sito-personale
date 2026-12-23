"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";
import type { CorrezioneRicorrente } from "@/lib/spese/ricorrenti";

// Correzioni alle uscite ricorrenti (migration 047). I movimenti non si toccano mai.

export type EsitoRicorrente = { error?: string };

const errore = (m: string) => (/ricorrenti_correzioni|does not exist|relation/i.test(m) ? "Manca la migration 047 su Supabase." : m);
const chiaveValida = (c: unknown): c is string => typeof c === "string" && c.length >= 1 && c.length <= 200;
const dataValida = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

export async function correggiRicorrente(c: CorrezioneRicorrente): Promise<EsitoRicorrente> {
  await requireWriter();
  if (!chiaveValida(c?.chiave) || typeof c.nascosta !== "boolean") return { error: "Richiesta non valida." };
  const nome = typeof c.nome === "string" ? c.nome.trim() : null;
  if (nome !== null && (nome.length < 1 || nome.length > 100)) return { error: "Scrivi un nome (max 100 caratteri)." };
  if (c.importo !== null && (!Number.isFinite(c.importo) || c.importo <= 0 || c.importo > 1_000_000)) return { error: "Importo non valido." };
  if (c.cadenza !== null && !["settimanale", "mensile", "annuale"].includes(c.cadenza)) return { error: "Cadenza non valida." };
  if (c.prossima !== null && !(typeof c.prossima === "string" && dataValida(c.prossima))) return { error: "Data non valida." };
  const { error } = await createAdminClient().from("ricorrenti_correzioni").upsert({
    chiave: c.chiave,
    nome,
    importo: c.importo === null ? null : Math.round(c.importo * 100) / 100,
    cadenza: c.cadenza,
    prossima: c.prossima,
    nascosta: c.nascosta,
    aggiornato_il: new Date().toISOString(),
  }, { onConflict: "chiave" });
  if (error) return { error: errore(error.message) };
  revalidatePath("/spese");
  return {};
}

// Torna a quello che Radar trova da solo nei movimenti.
export async function ripristinaRicorrente(chiave: string): Promise<EsitoRicorrente> {
  await requireWriter();
  if (!chiaveValida(chiave)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("ricorrenti_correzioni").delete().eq("chiave", chiave);
  if (error) return { error: errore(error.message) };
  revalidatePath("/spese");
  return {};
}
