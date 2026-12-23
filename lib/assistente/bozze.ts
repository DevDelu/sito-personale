import "server-only";
import { revalidatePath } from "next/cache";
import { inviaSubitoAGoogle } from "@/lib/agenda/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { creaAlimento } from "@/lib/alimentazione/queries";
import { riepilogoPasto, titoloPasto, type VocePasto } from "@/lib/alimentazione/pasto-assistente";
import { colonneMomento, type Momento } from "@/lib/alimentazione/momenti";
import type { EventoBozza } from "./evento";

export type EsitoBozza =
  | { ok: true; stato: "confermata" | "annullata"; titolo: string; messaggio: string }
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
  if (azione === "annulla") return { ok: true, stato: "annullata", titolo: bozza.titolo, messaggio: "Annullato, non ho salvato niente" };

  if (bozza.tipo === "evento") {
    const e = bozza.evento as EventoBozza;
    const { data: creato, error: errEvento } = await admin
      .from("eventi")
      .insert({
        titolo: bozza.titolo,
        luogo: e.luogo,
        data_inizio: e.inizio,
        data_fine: e.fine,
        tutto_il_giorno: e.tutto_il_giorno,
        categoria: "personale",
        source: "manuale",
        sync_status: "pending_push",
      })
      .select("id")
      .single();
    if (errEvento) {
      await admin.from("assistente_bozze").update({ stato: "in_attesa" }).eq("id", id);
      throw new Error(errEvento.message);
    }
    await admin.from("assistente_bozze").update({ movimento_id: creato.id }).eq("id", id);
    const google = await inviaSubitoAGoogle(creato.id);
    revalidatePath("/agenda");
    revalidatePath("/oggi");
    const messaggio =
      google === "inviato" ? "Registrato in Agenda e su Google Calendar"
      : google === "scollegato" ? "Registrato in Agenda. Google è scollegato: ricollegalo dall'Agenda"
      : "Registrato in Agenda. Su Google arriva alla prossima sincronizzazione";
    return { ok: true, stato: "confermata", titolo: bozza.titolo, messaggio };
  }

  if (bozza.tipo === "pasto") {
    const p = bozza.pasto as { tipo_pasto: string; momento?: string | null; voci: VocePasto[] } | null;
    // Gli alimenti nuovi entrano nel catalogo: la volta dopo si trovano subito.
    const idNuovi = await Promise.all(
      (p?.voci ?? []).map((v) =>
        v.nuovo
          ? creaAlimento({
              nome: v.nuovo.nomeCatalogo,
              kcal100g: v.nuovo.kcal_100g,
              proteine100g: v.nuovo.proteine_100g,
              carboidrati100g: v.nuovo.carboidrati_100g,
              grassi100g: v.nuovo.grassi_100g,
            })
              .then((a) => a.id)
              .catch(() => null) // il pasto si salva comunque
          : null
      )
    );
    const righe = (p?.voci ?? []).map((v, i) => ({
      data: bozza.data,
      tipo_pasto: p!.tipo_pasto,
      ...(p!.momento ? { momento: p!.momento } : {}),
      alimento_id: v.alimento_id ?? idNuovi[i],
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
    return { ok: true, stato: "confermata", titolo: bozza.titolo, messaggio: "Registrato in Alimentazione" };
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
  return {
    ok: true,
    stato: "confermata",
    titolo: bozza.titolo,
    messaggio: bozza.tipo === "spesa" ? "Registrata nelle Spese" : "Registrata nelle Entrate",
  };
}

// Cambia il pasto (spuntino, merenda…) di una proposta ancora da confermare.
// null se nel frattempo è stata chiusa.
export async function cambiaMomentoBozza(id: string, momento: Momento): Promise<string | null> {
  const admin = createAdminClient();
  const { data: b, error } = await admin.from("assistente_bozze").select("data, pasto").eq("id", id).eq("tipo", "pasto").maybeSingle();
  if (error) throw new Error(error.message);
  const voci = (b?.pasto as { voci?: VocePasto[] } | null)?.voci;
  if (!b || !voci) return null;
  const { data: fatta, error: errore } = await admin
    .from("assistente_bozze")
    .update({ pasto: { ...colonneMomento(momento), voci }, titolo: titoloPasto(momento, voci) })
    .eq("id", id)
    .eq("stato", "in_attesa")
    .select("id")
    .maybeSingle();
  if (errore) throw new Error(errore.message);
  return fatta ? riepilogoPasto(momento, b.data, voci) : null;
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
