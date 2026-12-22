import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizzaEvento } from "./giorni-interi";
import type { Evento, ImpostazioniAgenda, IntegrazioneGoogle } from "./types";

// Eventi che si sovrappongono al range [from, to): copre anche quelli
// iniziati prima ma ancora in corso (es. multi-giorno), non solo quelli con
// data_inizio dentro il range.
export async function getEventiRange(from: string, to: string): Promise<Evento[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("eventi")
    .select("*")
    .lt("data_inizio", to)
    .gt("data_fine", from)
    .order("data_inizio");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Evento[]).map(normalizzaEvento);
}

export async function getEvento(id: string): Promise<Evento | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("eventi").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalizzaEvento(data as Evento) : null;
}

// Riga singola (un solo utente): se assente, il collegamento Google non è
// mai stato avviato — trattato come stato "non_connesso" dal chiamante.
export async function getIntegrazioneGoogle(): Promise<IntegrazioneGoogle | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("integrazione_google").select("*").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}

// Riga singola (stessa convenzione di integrazione_google). Assente = mai
// creata (migration non ancora eseguita): trattata come promemoria attivo di
// default dal chiamante, per non bloccare l'invio se la riga manca.
export async function getImpostazioniAgenda(): Promise<ImpostazioniAgenda | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("agenda_impostazioni").select("*").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}
