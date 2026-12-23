"use server";

import { revalidatePath } from "next/cache";
import { ANTICIPI, AVVISI, SOGLIE, type ImpostazioniAvvisi } from "@/lib/avvisi/tipi";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWriter } from "@/lib/supabase/dal";

// Budget mensile delle uscite (una riga, id = 1). null lo toglie. Solo il proprietario.
export async function salvaBudget(importo: number | null): Promise<{ error?: string }> {
  await requireWriter();
  const admin = createAdminClient();
  if (importo === null) {
    const { error } = await admin.from("budget_spese").delete().eq("id", 1);
    if (error) return { error: error.message };
  } else {
    if (!Number.isFinite(importo) || importo <= 0 || importo > 1_000_000) return { error: "Importo non valido." };
    const { error } = await admin
      .from("budget_spese")
      .upsert({ id: 1, importo: Math.round(importo * 100) / 100, aggiornato_il: new Date().toISOString() });
    if (error) return { error: /budget_spese|does not exist|relation/i.test(error.message) ? "Manca la migration 041 su Supabase." : error.message };
  }
  revalidatePath("/oggi");
  revalidatePath("/impostazioni");
  return {};
}

// Promemoria dei pasti accesi/spenti (tabella promemoria_pasti, migration 043).
const MOMENTI = ["colazione", "spuntino-mattina", "pranzo", "spuntino-pomeriggio", "cena"];
export async function salvaPromemoriaPasto(momento: string, attivo: boolean): Promise<{ error?: string }> {
  await requireWriter();
  if (!MOMENTI.includes(momento) || typeof attivo !== "boolean") return { error: "Richiesta non valida." };
  const { error } = await createAdminClient()
    .from("promemoria_pasti")
    .upsert({ momento, attivo, aggiornato_il: new Date().toISOString() }, { onConflict: "momento" });
  if (error) return { error: /promemoria_pasti|does not exist|relation/i.test(error.message) ? "Manca la migration 043 su Supabase." : error.message };
  revalidatePath("/impostazioni");
  return {};
}

// Avvisi accesi/spenti, anticipo degli eventi e soglia dei prezzi (migration 044).
export async function salvaAvvisi(modifica: Partial<ImpostazioniAvvisi>): Promise<{ error?: string }> {
  await requireWriter();
  const riga: Record<string, boolean | number> = {};
  for (const [k, v] of Object.entries(modifica ?? {})) {
    const ok =
      k === "anticipo_min" ? ANTICIPI.some((a) => a.minuti === v)
      : k === "soglia_pct" ? SOGLIE.some((s) => s === v)
      : AVVISI.some((a) => a.chiave === k) && typeof v === "boolean";
    if (!ok) return { error: "Richiesta non valida." };
    riga[k] = v;
  }
  if (!Object.keys(riga).length) return { error: "Richiesta non valida." };
  const { error } = await createAdminClient()
    .from("avvisi_impostazioni")
    .upsert({ id: 1, ...riga, aggiornato_il: new Date().toISOString() });
  if (error) return { error: "diario" in riga && /diario/i.test(error.message) ? "Manca la migration 047 su Supabase." : /avvisi_impostazioni|does not exist|relation/i.test(error.message) ? "Manca la migration 044 su Supabase." : error.message };
  revalidatePath("/impostazioni");
  return {};
}
