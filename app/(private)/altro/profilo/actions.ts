"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { leggiScelte } from "@/lib/alimentazione/obiettivo";
import { salvaProfilo } from "@/lib/alimentazione/queries";

export type SalvaProfiloState = { error?: string } | undefined;

export async function aggiornaProfilo(_prevState: SalvaProfiloState, formData: FormData): Promise<SalvaProfiloState> {
  await requireWriter();

  const altezzaCm = Number(String(formData.get("altezza_cm") ?? "").trim().replace(",", "."));
  const eta = Number(String(formData.get("eta") ?? "").trim());
  if (!(altezzaCm >= 100 && altezzaCm <= 250)) return { error: "Scrivi l'altezza in centimetri, per esempio 178." };
  if (!Number.isInteger(eta) || eta < 1 || eta > 120) return { error: "Scrivi l'età in anni." };

  const testo = (campo: string) => String(formData.get(campo) ?? "");
  const scelte = leggiScelte(testo("attivita"), testo("fase"), testo("percentuale"));
  if (!scelte) return { error: "Scegli attività e obiettivo." };

  try {
    await salvaProfilo({ altezzaCm, eta, ...scelte });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/altro/profilo");
  revalidatePath("/alimentazione");
  revalidatePath("/oggi");
}
