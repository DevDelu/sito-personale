"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { collegaGarmin, scollegaGarmin, sincronizzaGarmin } from "@/lib/garmin/queries";

export type EsitoGarmin = { error?: string; giorni?: number };

function messaggio(e: unknown): string {
  const m = (e as Error).message;
  if (/garmin_collegamento|salute_giorni|does not exist|relation/i.test(m)) return "Manca la migration 048 su Supabase.";
  if ((e as Error).name === "TimeoutError") return "Garmin non risponde: riprova tra poco.";
  return m;
}

function rinfresca() {
  revalidatePath("/altro/collegamenti");
  revalidatePath("/oggi/salute");
}

// La chiave arriva una volta sola, si prova con Garmin e si salva cifrata.
export async function collega(chiave: string, prova: boolean): Promise<EsitoGarmin> {
  await requireWriter();
  const k = typeof chiave === "string" ? chiave.trim() : "";
  if (k.length < 10 || k.length > 4000 || /\s/.test(k)) return { error: "Incolla la chiave intera, senza spazi." };
  try {
    await collegaGarmin(k, prova === true);
    const giorni = await sincronizzaGarmin();
    rinfresca();
    return { giorni };
  } catch (e) {
    rinfresca();
    return { error: messaggio(e) };
  }
}

export async function aggiornaGarmin(): Promise<EsitoGarmin> {
  await requireWriter();
  try {
    const giorni = await sincronizzaGarmin();
    rinfresca();
    return { giorni };
  } catch (e) {
    rinfresca();
    return { error: messaggio(e) };
  }
}

export async function scollega(): Promise<EsitoGarmin> {
  await requireWriter();
  try {
    await scollegaGarmin();
    rinfresca();
    return {};
  } catch (e) {
    return { error: messaggio(e) };
  }
}
