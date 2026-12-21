import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSchedaEsercizi } from "./queries";
import { COLONNE_CANDIDATA, sessioneDaRiusare, type SessioneCandidata } from "./sessione-vuota";

// L'id della sessione vuota da riprendere; null se ne va creata una nuova. In
// caso di errore di lettura si torna al comportamento di sempre. Sola lettura.
export async function riprendiSessioneVuota(schedaId: string): Promise<string | null> {
  const admin = createAdminClient();
  // Stesso formato di `data` usato da creaSessione.
  const oggi = new Date().toISOString().slice(0, 10);
  const { data: candidate, error } = await admin
    .from("sessioni")
    .select(COLONNE_CANDIDATA.join(", "))
    .eq("scheda_id", schedaId)
    .eq("data", oggi);
  if (error || !candidate?.length) return null;

  const righeCandidate = candidate as unknown as SessioneCandidata[];
  const serie = await admin
    .from("sessioni_log")
    .select("sessione_id")
    .in("sessione_id", righeCandidate.map((s) => s.id));
  if (serie.error) return null;

  return sessioneDaRiusare(
    righeCandidate,
    new Set((serie.data ?? []).map((l) => l.sessione_id as string)),
    await getSchedaEsercizi(schedaId)
  );
}
