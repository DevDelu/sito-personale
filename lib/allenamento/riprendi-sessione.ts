import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSchedaEsercizi } from "./queries";
import { ETA_MASSIMA_RIUSO_MS, sessioneDaRiusare, type SessioneCandidata } from "./sessione-vuota";

// L'id della sessione vuota da riprendere, con la struttura della scheda
// aggiornata a com'è adesso; null se ne va creata una nuova. In caso di dubbio
// (un errore di lettura o scrittura) si torna al comportamento di sempre.
// Scrive: il chiamante deve aver già passato `requireWriter()`.
export async function riprendiSessioneVuota(schedaId: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data: candidate, error } = await admin
    .from("sessioni")
    .select("id, created_at, durata_min, sensazione, note")
    .eq("scheda_id", schedaId)
    .gte("created_at", new Date(Date.now() - ETA_MASSIMA_RIUSO_MS).toISOString());
  if (error || !candidate?.length) return null;

  const ids = candidate.map((s) => s.id as string);
  const serie = await admin.from("sessioni_log").select("sessione_id").in("sessione_id", ids);
  if (serie.error) return null;

  const id = sessioneDaRiusare(
    candidate as SessioneCandidata[],
    new Set((serie.data ?? []).map((l) => l.sessione_id as string))
  );
  if (!id) return null;

  const righe = await getSchedaEsercizi(schedaId);
  if (righe.length === 0) return null;
  const aggiornata = await admin.from("sessioni").update({ scheda_snapshot: righe }).eq("id", id);
  return aggiornata.error ? null : id;
}
