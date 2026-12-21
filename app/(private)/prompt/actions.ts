"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";
import { BackupNonValido, mappaBackup } from "@/lib/prompt-builder/import-backup";
import { MAX_DOCUMENTO, type Documento } from "@/lib/prompt-builder/modello";
import { documentiCompleti } from "@/lib/prompt-builder/queries";

// Scritture del Prompt Builder: solo il proprietario (requireWriter, il tester
// è già fermato dal proxy). Ogni input è ricontrollato qui.

export type Esito<T = undefined> = { error?: string; dati?: T };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CRONOLOGIA = 60;

function campo(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}
const idOk = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const aggiorna = () => revalidatePath("/prompt");

export type DatiProgetto = {
  nome: string;
  cliente: string;
  riservato: boolean;
  obiettivo_perimetro: string;
  fase_stato: string;
  vincoli: string;
  glossario: string;
  stile_cliente: string;
  note: string;
};

export async function salvaProgetto(id: string | null, d: DatiProgetto): Promise<Esito<{ id: string }>> {
  await requireWriter();
  const nome = campo(d?.nome, 200);
  if (!nome) return { error: "Dai un nome al progetto." };
  const riga = {
    nome,
    cliente: campo(d.cliente, 200),
    riservato: d.riservato === true,
    obiettivo_perimetro: campo(d.obiettivo_perimetro, 5000),
    fase_stato: campo(d.fase_stato, 5000),
    vincoli: campo(d.vincoli, 5000),
    glossario: campo(d.glossario, 5000),
    stile_cliente: campo(d.stile_cliente, 5000),
    note: campo(d.note, 5000),
    updated_at: new Date().toISOString(),
  };
  const admin = createAdminClient();
  if (id) {
    if (!idOk(id)) return { error: "Progetto non valido." };
    const { error } = await admin.from("pb_progetti").update(riga).eq("id", id);
    if (error) return { error: error.message };
    aggiorna();
    return { dati: { id } };
  }
  const { data, error } = await admin.from("pb_progetti").insert(riga).select("id").single();
  if (error) return { error: error.message };
  aggiorna();
  return { dati: { id: data.id as string } };
}

// Persone, documenti e cronologia del progetto vanno via con lui (on delete cascade).
export async function eliminaProgetto(id: string): Promise<Esito> {
  await requireWriter();
  if (!idOk(id)) return { error: "Progetto non valido." };
  const { error } = await createAdminClient().from("pb_progetti").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export type DatiPersona = { nome: string; ruolo: string; organizzazione: string; rapporto: string; note: string };

export async function salvaPersona(progettoId: string, id: string | null, d: DatiPersona): Promise<Esito> {
  await requireWriter();
  if (!idOk(progettoId) || (id !== null && !idOk(id))) return { error: "Dati non validi." };
  const nome = campo(d?.nome, 200);
  if (!nome) return { error: "Scrivi il nome della persona." };
  const riga = {
    nome,
    ruolo: campo(d.ruolo, 200),
    organizzazione: campo(d.organizzazione, 200),
    rapporto: campo(d.rapporto, 200),
    note: campo(d.note, 2000),
  };
  const admin = createAdminClient();
  const { error } = id
    ? await admin.from("pb_persone").update(riga).eq("id", id).eq("progetto_id", progettoId)
    : await admin.from("pb_persone").insert({ ...riga, progetto_id: progettoId });
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function eliminaPersona(id: string): Promise<Esito> {
  await requireWriter();
  if (!idOk(id)) return { error: "Persona non valida." };
  const { error } = await createAdminClient().from("pb_persone").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

// Il testo arriva già estratto dal browser (PDF, Word, testo): qui si salva soltanto.
export async function aggiungiDocumento(progettoId: string, nome: string, testo: string): Promise<Esito> {
  await requireWriter();
  if (!idOk(progettoId)) return { error: "Progetto non valido." };
  const pulito =
    typeof testo === "string" ? testo.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_DOCUMENTO) : "";
  if (!pulito) return { error: "Il documento non contiene testo leggibile. Se è una scansione, incolla il testo." };
  const { error } = await createAdminClient()
    .from("pb_documenti")
    .insert({ progetto_id: progettoId, nome: campo(nome, 200) ?? "Testo incollato", testo: pulito });
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function eliminaDocumento(id: string): Promise<Esito> {
  await requireWriter();
  if (!idOk(id)) return { error: "Documento non valido." };
  const { error } = await createAdminClient().from("pb_documenti").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function testiDocumenti(ids: string[]): Promise<Esito<Documento[]>> {
  await requireWriter();
  if (!Array.isArray(ids) || ids.length > 50 || !ids.every(idOk)) return { error: "Documenti non validi." };
  try {
    return { dati: await documentiCompleti(ids) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function salvaProfilo(testo: string): Promise<Esito> {
  await requireWriter();
  const t = campo(testo, 1000);
  const admin = createAdminClient();
  const { error } = t
    ? await admin.from("pb_profilo").upsert({ id: true, testo: t, updated_at: new Date().toISOString() })
    : await admin.from("pb_profilo").delete().eq("id", true);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export type DatiCronologia = {
  progettoId: string | null;
  deliverable: string;
  target: "gemini" | "claude";
  richiesta: string;
  prompt: string;
};

export async function aggiungiCronologia(d: DatiCronologia): Promise<Esito> {
  await requireWriter();
  if (d.progettoId !== null && !idOk(d.progettoId)) return { error: "Progetto non valido." };
  if (d.target !== "gemini" && d.target !== "claude") return { error: "Target non valido." };
  const prompt = typeof d.prompt === "string" ? d.prompt.slice(0, 50_000) : "";
  if (!prompt.trim()) return {};
  const admin = createAdminClient();
  const { error } = await admin.from("pb_cronologia").insert({
    progetto_id: d.progettoId,
    deliverable: campo(d.deliverable, 100) ?? "",
    target: d.target,
    richiesta: (typeof d.richiesta === "string" ? d.richiesta : "").slice(0, 300),
    prompt,
  });
  if (error) return { error: error.message };
  // Si tengono solo gli ultimi 60 prompt.
  const { data: vecchi } = await admin
    .from("pb_cronologia")
    .select("id")
    .order("created_at", { ascending: false })
    .range(MAX_CRONOLOGIA, MAX_CRONOLOGIA + 200);
  if (vecchi?.length) await admin.from("pb_cronologia").delete().in("id", vecchi.map((v) => v.id));
  aggiorna();
  return {};
}

export async function eliminaCronologia(id: string): Promise<Esito> {
  await requireWriter();
  if (!idOk(id)) return { error: "Voce non valida." };
  const { error } = await createAdminClient().from("pb_cronologia").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

// Import del backup JSON dell'artefatto: upsert su id_esterno, quindi rilanciarlo
// aggiorna e non duplica.
export async function importaBackup(testoJson: string): Promise<Esito<{ progetti: number; persone: number; documenti: number }>> {
  await requireWriter();
  if (typeof testoJson !== "string" || testoJson.length > 15_000_000) return { error: "File troppo grande." };
  let m;
  try {
    m = mappaBackup(JSON.parse(testoJson));
  } catch (e) {
    return { error: e instanceof BackupNonValido ? e.message : "Il file non è un backup valido." };
  }
  const admin = createAdminClient();
  const ora = new Date().toISOString();
  if (m.progetti.length) {
    const { error } = await admin
      .from("pb_progetti")
      .upsert(m.progetti.map((p) => ({ ...p, updated_at: ora })), { onConflict: "id_esterno" });
    if (error) return { error: error.message };
  }
  const { data: mappa, error: errMappa } = await admin
    .from("pb_progetti")
    .select("id, id_esterno")
    .in("id_esterno", m.progetti.map((p) => p.id_esterno));
  if (errMappa) return { error: errMappa.message };
  const idDi = new Map((mappa ?? []).map((r) => [r.id_esterno as string, r.id as string]));

  const persone = m.persone
    .filter((a) => idDi.has(a.progetto_esterno))
    .map(({ progetto_esterno, ...a }) => ({ ...a, progetto_id: idDi.get(progetto_esterno)! }));
  const documenti = m.documenti
    .filter((d) => idDi.has(d.progetto_esterno))
    .map(({ progetto_esterno, ...d }) => ({ ...d, progetto_id: idDi.get(progetto_esterno)! }));
  const cronologia = m.cronologia
    .slice(-MAX_CRONOLOGIA)
    .map(({ progetto_esterno, ...h }) => ({ ...h, progetto_id: progetto_esterno ? idDi.get(progetto_esterno) ?? null : null }));

  for (const [tabella, righe] of [["pb_persone", persone], ["pb_documenti", documenti], ["pb_cronologia", cronologia]] as const) {
    if (!righe.length) continue;
    const { error } = await admin.from(tabella).upsert(righe as Record<string, unknown>[], { onConflict: "id_esterno" });
    if (error) return { error: error.message };
  }
  if (m.profilo) await admin.from("pb_profilo").upsert({ id: true, testo: m.profilo, updated_at: ora });
  aggiorna();
  return { dati: { progetti: m.progetti.length, persone: persone.length, documenti: documenti.length } };
}
