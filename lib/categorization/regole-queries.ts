import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { RegolaUtente } from "./regole-utente";

export type RegolaConCategoria = RegolaUtente & { categoria_id: string | null };

// Regole di Lorenzo con il nome della categoria. Se la tabella non c'è ancora
// (migration 039 non eseguita) l'import continua con le sole regole del codice.
export async function regoleUtente(): Promise<{ regole: RegolaConCategoria[]; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient()
    .from("regole_categorie")
    .select("id, ordine, contiene, tipo, fonte, azione, categoria_id, titolo, attiva, categorie(nome)")
    .order("ordine")
    .order("created_at");
  if (error) {
    if (/regole_categorie|does not exist|relation/i.test(error.message)) return { regole: [], mancaTabella: true };
    throw new Error(error.message);
  }
  return {
    regole: (data ?? []).map((r) => {
      const cat = r.categorie as unknown as { nome: string } | { nome: string }[] | null;
      const nome = Array.isArray(cat) ? cat[0]?.nome ?? null : cat?.nome ?? null;
      return {
        id: r.id as string,
        ordine: r.ordine as number,
        contiene: r.contiene as string,
        tipo: r.tipo as RegolaUtente["tipo"],
        fonte: r.fonte as RegolaUtente["fonte"],
        azione: r.azione as RegolaUtente["azione"],
        categoria_id: r.categoria_id as string | null,
        categoria: nome,
        titolo: r.titolo as string | null,
        attiva: r.attiva as boolean,
      };
    }),
    mancaTabella: false,
  };
}
