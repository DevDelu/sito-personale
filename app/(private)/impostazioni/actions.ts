"use server";

import { revalidatePath } from "next/cache";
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
