import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Documento, Persona, Progetto } from "./modello";
import { PROFILO_DEFAULT } from "./modello";

// Letture del Prompt Builder (solo server, service role). Le scritture sono
// nelle Server Action di app/(private)/prompt/actions.ts.

export type ProgettoConConteggi = Progetto & { updated_at: string; persone: number; documenti: number };
export type DocumentoBreve = Omit<Documento, "testo"> & { caratteri: number };
export type VoceCronologia = {
  id: string;
  progetto_id: string | null;
  progetto_nome: string | null;
  deliverable: string;
  target: "gemini" | "claude";
  richiesta: string;
  prompt: string;
  created_at: string;
};

const CAMPI_PROGETTO =
  "id, nome, cliente, riservato, obiettivo_perimetro, fase_stato, vincoli, glossario, stile_cliente, note, updated_at";

export async function datiPromptBuilder() {
  const admin = createAdminClient();
  const [progetti, persone, documenti, cronologia, profilo] = await Promise.all([
    admin.from("pb_progetti").select(CAMPI_PROGETTO).order("updated_at", { ascending: false }),
    admin.from("pb_persone").select("id, progetto_id, nome, ruolo, organizzazione, rapporto, note").order("created_at"),
    admin.from("pb_documenti").select("id, progetto_id, nome, caratteri").order("created_at"),
    admin
      .from("pb_cronologia")
      .select("id, progetto_id, deliverable, target, richiesta, prompt, created_at")
      .order("created_at", { ascending: false })
      .limit(60),
    admin.from("pb_profilo").select("testo").maybeSingle(),
  ]);
  const errore = progetti.error ?? persone.error ?? documenti.error ?? cronologia.error ?? profilo.error;
  if (errore) throw new Error(errore.message);

  const pp = (persone.data ?? []) as Persona[];
  const dd = (documenti.data ?? []) as DocumentoBreve[];
  const lista = ((progetti.data ?? []) as (Progetto & { updated_at: string })[]).map((p) => ({
    ...p,
    persone: pp.filter((x) => x.progetto_id === p.id).length,
    documenti: dd.filter((x) => x.progetto_id === p.id).length,
  }));
  const nomi = new Map(lista.map((p) => [p.id, p.nome]));
  return {
    progetti: lista as ProgettoConConteggi[],
    persone: pp,
    documenti: dd,
    cronologia: ((cronologia.data ?? []) as Omit<VoceCronologia, "progetto_nome">[]).map((h) => ({
      ...h,
      progetto_nome: h.progetto_id ? nomi.get(h.progetto_id) ?? null : null,
    })),
    profilo: (profilo.data?.testo as string | undefined) ?? PROFILO_DEFAULT,
  };
}

export async function progettoPerId(id: string): Promise<Progetto | null> {
  const { data, error } = await createAdminClient().from("pb_progetti").select(CAMPI_PROGETTO).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Progetto | null) ?? null;
}

export async function documentiCompleti(ids: string[]): Promise<Documento[]> {
  if (ids.length === 0) return [];
  const { data, error } = await createAdminClient().from("pb_documenti").select("id, progetto_id, nome, testo").in("id", ids);
  if (error) throw new Error(error.message);
  return (data ?? []) as Documento[];
}
