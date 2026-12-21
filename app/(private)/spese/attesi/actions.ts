"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";
import { MESI_CADENZA, type CadenzaAttesa } from "@/lib/spese/attesi";

// Bollette e abbonamenti attesi (/spese/attesi). Solo il proprietario.

export type EsitoAttesa = { error?: string };

export type DatiAttesa = {
  nome: string;
  contiene: string;
  importo: number;
  tolleranzaPct: number;
  cadenza: CadenzaAttesa;
  primaScadenza: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const aggiorna = () => revalidatePath("/spese/attesi");

function valida(d: DatiAttesa): string | null {
  const nome = typeof d?.nome === "string" ? d.nome.trim() : "";
  const contiene = typeof d?.contiene === "string" ? d.contiene.trim() : "";
  if (nome.length < 1 || nome.length > 100) return "Scrivi un nome (max 100 caratteri).";
  if (contiene.length < 2 || contiene.length > 100) return "Scrivi il testo da cercare nei movimenti (almeno 2 caratteri).";
  if (!Number.isFinite(d.importo) || d.importo <= 0 || d.importo > 1_000_000) return "Importo non valido.";
  if (!Number.isInteger(d.tolleranzaPct) || d.tolleranzaPct < 0 || d.tolleranzaPct > 100) return "Tolleranza non valida.";
  if (!(d.cadenza in MESI_CADENZA)) return "Cadenza non valida.";
  if (typeof d.primaScadenza !== "string" || !DATA.test(d.primaScadenza) || Number.isNaN(Date.parse(d.primaScadenza)))
    return "Data non valida.";
  return null;
}

export async function creaAttesa(d: DatiAttesa): Promise<EsitoAttesa> {
  await requireWriter();
  const errore = valida(d);
  if (errore) return { error: errore };
  const { error } = await createAdminClient().from("pagamenti_attesi").insert({
    nome: d.nome.trim(),
    contiene: d.contiene.trim(),
    importo: Math.round(d.importo * 100) / 100,
    tolleranza_pct: d.tolleranzaPct,
    cadenza: d.cadenza,
    prima_scadenza: d.primaScadenza,
  });
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function attivaAttesa(id: string, attivo: boolean): Promise<EsitoAttesa> {
  await requireWriter();
  if (!UUID.test(id) || typeof attivo !== "boolean") return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("pagamenti_attesi").update({ attivo }).eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}

export async function eliminaAttesa(id: string): Promise<EsitoAttesa> {
  await requireWriter();
  if (!UUID.test(id)) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient().from("pagamenti_attesi").delete().eq("id", id);
  if (error) return { error: error.message };
  aggiorna();
  return {};
}
