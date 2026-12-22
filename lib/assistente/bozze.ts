import "server-only";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { inviaEventoAGoogle } from "@/lib/agenda/sync";
import type { EventoProposto } from "./evento";
import { createAdminClient } from "@/lib/supabase/admin";

export type EsitoBozza =
  | { ok: true; stato: "confermata" | "annullata"; titolo: string }
  | { ok: false; motivo: "gia-gestita" };

// Il passaggio in_attesa → confermata/annullata è un UPDATE condizionato:
// un doppio tap (o un retry di Telegram) trova la riga già gestita e non
// inserisce il movimento due volte.
export async function chiudiBozza(id: string, azione: "conferma" | "annulla"): Promise<EsitoBozza> {
  const admin = createAdminClient();
  const { data: bozza, error } = await admin
    .from("assistente_bozze")
    .update({ stato: azione === "conferma" ? "confermata" : "annullata" })
    .eq("id", id)
    .eq("stato", "in_attesa")
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!bozza) return { ok: false, motivo: "gia-gestita" };
  if (azione === "annulla") return { ok: true, stato: "annullata", titolo: bozza.titolo };

  if (bozza.tipo === "pasto") {
    const p = bozza.pasto as { tipo_pasto: string; voci: { alimento_id: string | null; alimento_nome: string; quantita_g: number; kcal: number; proteine_g: number; carboidrati_g: number; grassi_g: number }[] } | null;
    const righe = (p?.voci ?? []).map((v) => ({
      data: bozza.data,
      tipo_pasto: p!.tipo_pasto,
      alimento_id: v.alimento_id,
      alimento_nome: v.alimento_nome,
      quantita_g: v.quantita_g,
      kcal: v.kcal,
      proteine_g: v.proteine_g,
      carboidrati_g: v.carboidrati_g,
      grassi_g: v.grassi_g,
      note: "Dall'assistente",
    }));
    const { error: errPasti } = righe.length ? await admin.from("pasti").insert(righe) : { error: null };
    if (errPasti) {
      await admin.from("assistente_bozze").update({ stato: "in_attesa" }).eq("id", id);
      throw new Error(errPasti.message);
    }
    revalidatePath("/alimentazione");
    revalidatePath("/oggi");
    return { ok: true, stato: "confermata", titolo: bozza.titolo };
  }

  if (bozza.tipo === "evento") {
    const { data: evento, error: errEvento } = await admin
      .from("eventi")
      .insert({ ...(bozza.evento as EventoProposto), colore: null, source: "manuale", sync_status: "pending_push" })
      .select("id")
      .single();
    if (errEvento) {
      await admin.from("assistente_bozze").update({ stato: "in_attesa" }).eq("id", id);
      throw new Error(errEvento.message);
    }
    await admin.from("assistente_bozze").update({ movimento_id: evento.id }).eq("id", id);
    revalidatePath("/agenda");
    revalidatePath("/oggi");
    // Google dopo la risposta: se non va, l'evento resta in Radar e parte con la prossima sync.
    after(() => inviaEventoAGoogle(evento.id).catch((e) => console.error("[assistente] evento non inviato a Google", (e as Error).message)));
    return { ok: true, stato: "confermata", titolo: bozza.titolo };
  }

  const tabella = bozza.tipo === "spesa" ? "spese" : "depositi";
  const { data: mov, error: errIns } = await admin
    .from(tabella)
    .insert({
      importo: bozza.importo,
      titolo: bozza.titolo,
      descrizione: bozza.descrizione,
      categoria_id: bozza.categoria_id,
      data: bozza.data,
      fonte: "assistente",
    })
    .select("id")
    .single();
  if (errIns) {
    // Rimette la bozza in attesa: Lorenzo può ritoccare Conferma.
    await admin.from("assistente_bozze").update({ stato: "in_attesa" }).eq("id", id);
    throw new Error(errIns.message);
  }
  await admin.from("assistente_bozze").update({ movimento_id: mov.id }).eq("id", id);
  revalidatePath("/spese");
  return { ok: true, stato: "confermata", titolo: bozza.titolo };
}

// Annulla le proposte mai arrivate a Lorenzo. Condizionato su in_attesa: quelle
// già salvate (o già chiuse) non si toccano.
export async function annullaBozzeInAttesa(ids: string[]): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("assistente_bozze")
    .update({ stato: "annullata" })
    .in("id", ids)
    .eq("stato", "in_attesa");
  if (error) throw new Error(error.message);
}

// true se l'update è nuovo, false se Telegram lo sta ripetendo.
export async function segnaUpdate(updateId: number): Promise<boolean> {
  const admin = createAdminClient();
  const { error } = await admin.from("telegram_update_visti").insert({ update_id: updateId });
  if (!error) return true;
  if (error.code === "23505") return false; // unique_violation: già visto
  throw new Error(error.message);
}
