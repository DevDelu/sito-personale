"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { salvaProfilo } from "@/lib/alimentazione/queries";

export type SalvaProfiloState = { error?: string } | undefined;

export async function aggiornaProfilo(_prevState: SalvaProfiloState, formData: FormData): Promise<SalvaProfiloState> {
  await requireWriter();

  const altezzaCm = Number(String(formData.get("altezza_cm") ?? "").trim().replace(",", "."));
  const eta = Number(String(formData.get("eta") ?? "").trim());
  if (!(altezzaCm >= 100 && altezzaCm <= 250)) return { error: "Scrivi l'altezza in centimetri, per esempio 178." };
  if (!Number.isInteger(eta) || eta < 1 || eta > 120) return { error: "Scrivi l'età in anni." };

  try {
    await salvaProfilo({ altezzaCm, eta });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/altro/profilo");
  revalidatePath("/alimentazione");
}
