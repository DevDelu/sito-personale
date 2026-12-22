"use server";

import { revalidatePath } from "next/cache";
import { idGoogleCompleanno } from "@/lib/agenda/compleanni-google";
import { decryptToken } from "@/lib/agenda/crypto";
import { deleteEventFromGoogle, refreshAccessToken } from "@/lib/agenda/google-client";
import { dataValida, type NuovoCompleanno } from "@/lib/avvisi/compleanni";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";

// Compleanni (/agenda/compleanni, migration 044). Solo il proprietario.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function valido(c: NuovoCompleanno): boolean {
  if (typeof c?.nome !== "string") return false;
  const nome = c.nome.trim();
  const annoOk = c.anno === null || (Number.isInteger(c.anno) && c.anno >= 1900 && c.anno <= new Date().getUTCFullYear());
  return nome.length >= 1 && nome.length <= 80 && annoOk && dataValida(c.giorno, c.mese, c.anno);
}

export async function aggiungiCompleanni(lista: NuovoCompleanno[]): Promise<{ error?: string }> {
  await requireWriter();
  if (!Array.isArray(lista) || !lista.length || lista.length > 200 || !lista.every(valido)) return { error: "Controlla le righe e riprova." };
  const { error } = await createAdminClient()
    .from("compleanni")
    .insert(lista.map((c) => ({ nome: c.nome.trim(), giorno: c.giorno, mese: c.mese, anno: c.anno })));
  if (error) return { error: "Non sono riuscito a salvare. Riprova." };
  revalidatePath("/agenda/compleanni");
  revalidatePath("/agenda");
  return {};
}

export async function eliminaCompleanno(id: string): Promise<{ error?: string; avviso?: string }> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Richiesta non valida." };
  const admin = createAdminClient();
  // select("*"): google_il c'è solo dalla migration 045.
  const { data: riga } = await admin.from("compleanni").select("*").eq("id", id).maybeSingle();
  let rimastoSuGoogle = Boolean(riga?.google_il);
  if (rimastoSuGoogle) {
    try {
      const { data: integrazione } = await admin.from("integrazione_google").select("*").limit(1).maybeSingle();
      if (integrazione?.stato === "connesso" && integrazione.refresh_token_enc) {
        const tokens = await refreshAccessToken(decryptToken(integrazione.refresh_token_enc));
        await deleteEventFromGoogle(idGoogleCompleanno(id), tokens.access_token);
        rimastoSuGoogle = false;
      }
    } catch {
      // Come per gli eventi: Google irraggiungibile non blocca, si avvisa.
    }
  }
  const { error } = await admin.from("compleanni").delete().eq("id", id);
  if (error) return { error: "Non sono riuscito a toglierlo. Riprova." };
  revalidatePath("/agenda/compleanni");
  revalidatePath("/agenda");
  return rimastoSuGoogle ? { avviso: "Tolto solo da Radar: cancellalo anche su Google" } : {};
}
