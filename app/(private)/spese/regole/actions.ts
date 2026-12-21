"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";

// Regole di categorizzazione dall'app (/spese/regole). Solo il proprietario.

export type EsitoRegola = { error?: string; trovati?: number; aggiornati?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPI = new Set(["spesa", "entrata", "tutti"]);
const FONTI = new Set(["crypto", "intesa", "traderepublic"]);
const aggiorna = () => {
  revalidatePath("/spese/regole");
  revalidatePath("/spese");
};

export type DatiRegola = {
  contiene: string;
  tipo: "spesa" | "entrata" | "tutti";
  fonte: string | null;
  azione: "categoria" | "escludi";
  categoriaId: string | null;
  titolo: string;
};

function valida(d: DatiRegola): string | null {
  const c = typeof d?.contiene === "string" ? d.contiene.trim() : "";
  if (c.length < 2 || c.length > 200) return "Scrivi il testo da cercare (almeno 2 caratteri).";
  if (!TIPI.has(d.tipo)) return "Tipo non valido.";
  if (d.fonte && !FONTI.has(d.fonte)) return "Fonte non valida.";
  if (d.azione !== "categoria" && d.azione !== "escludi") return "Azione non valida.";
  if (d.azione === "categoria" && (!d.categoriaId || !UUID.test(d.categoriaId))) return "Scegli la categoria.";
  if (typeof d.titolo === "string" && d.titolo.length > 200) return "Titolo troppo lungo.";
  return null;
}

export async function creaRegola(d: DatiRegola): Promise<EsitoRegola> {
  await requireWriter();
  const errore = valida(d);
  if (errore) return { error: errore };
  const admin = createAdminClient();
  const { data: ultima } = await admin.from("regole_categorie").select("ordine").order("ordine", { ascending: false }).limit(1).maybeSingle();
  const { error } = await admin.from("regole_categorie").insert({
    contiene: d.contiene.trim(),
    tipo: d.tipo,
    fonte: d.fonte || null,
    azione: d.azione,
    categoria_id: d.azione === "categoria" ? d.categoriaId : null,
    titolo: d.titolo?.trim() || null,
    ordine: ((ultima?.ordine as number | undefined) ?? 0) + 10,
  });
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function attivaRegola(id: string, attiva: boolean): Promise<EsitoRegola> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Regola non valida." };
  const { error } = await createAdminClient().from("regole_categorie").update({ attiva: attiva === true }).eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function eliminaRegola(id: string): Promise<EsitoRegola> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Regola non valida." };
  const { error } = await createAdminClient().from("regole_categorie").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

// Sposta una regola di un posto: si riscrive l'ordine di tutte (sono poche).
export async function spostaRegola(id: string, verso: "su" | "giu"): Promise<EsitoRegola> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Regola non valida." };
  const admin = createAdminClient();
  const { data, error } = await admin.from("regole_categorie").select("id").order("ordine").order("created_at");
  if (error) return { error: error.message };
  const ids = (data ?? []).map((r) => r.id as string);
  const i = ids.indexOf(id);
  const j = verso === "su" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return {};
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    const { error: e } = await admin.from("regole_categorie").update({ ordine: (k + 1) * 10 }).eq("id", ids[k]);
    if (e) return { error: e.message };
  }
  aggiorna();
  return {};
}

// --- Riapplicare una regola allo storico ---------------------------------

const escapeLike = (t: string) => t.replace(/[\\%_]/g, (c) => "\\" + c);

async function movimentiDaCambiare(id: string) {
  const admin = createAdminClient();
  const { data: r, error } = await admin.from("regole_categorie").select("contiene, tipo, fonte, azione, categoria_id").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!r || r.azione !== "categoria" || !r.categoria_id) return null;
  const tabelle = r.tipo === "spesa" ? ["spese"] : r.tipo === "entrata" ? ["depositi"] : ["spese", "depositi"];
  const modello = `%${escapeLike(String(r.contiene).trim())}%`;
  const daCambiare: { tabella: string; ids: string[] }[] = [];
  for (const tabella of tabelle) {
    const ids = new Set<string>();
    for (const campo of ["titolo", "descrizione", "dettaglio"]) {
      let q = admin.from(tabella).select("id").ilike(campo, modello).or(`categoria_id.is.null,categoria_id.neq.${r.categoria_id}`).limit(5000);
      if (r.fonte) q = q.eq("fonte", r.fonte);
      const { data, error: e } = await q;
      if (e) throw new Error(e.message);
      for (const x of data ?? []) ids.add(x.id as string);
    }
    daCambiare.push({ tabella, ids: [...ids] });
  }
  return { categoriaId: r.categoria_id as string, daCambiare };
}

export async function anteprimaStorico(id: string): Promise<EsitoRegola> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Regola non valida." };
  try {
    const m = await movimentiDaCambiare(id);
    if (!m) return { error: "Solo le regole che assegnano una categoria si riapplicano allo storico." };
    return { trovati: m.daCambiare.reduce((n, t) => n + t.ids.length, 0) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function applicaAlloStorico(id: string): Promise<EsitoRegola> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Regola non valida." };
  try {
    const m = await movimentiDaCambiare(id);
    if (!m) return { error: "Solo le regole che assegnano una categoria si riapplicano allo storico." };
    const admin = createAdminClient();
    let aggiornati = 0;
    for (const { tabella, ids } of m.daCambiare) {
      for (let i = 0; i < ids.length; i += 200) {
        const blocco = ids.slice(i, i + 200);
        const { error } = await admin.from(tabella).update({ categoria_id: m.categoriaId }).in("id", blocco);
        if (error) return { error: error.message, aggiornati };
        aggiornati += blocco.length;
      }
    }
    aggiorna();
    return { aggiornati };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
