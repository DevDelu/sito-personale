"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { salvaBuste, togliBusta } from "@/lib/buste-paga/queries";
import type { TipoBusta } from "@/lib/buste-paga/tipi";
import { validaBusta } from "@/lib/buste-paga/valida";

export type EsitoBuste = { error?: string };

const MAX_BUSTE = 60;

export async function confermaBuste(dati: unknown[]): Promise<EsitoBuste> {
  await requireWriter();
  if (!Array.isArray(dati) || !dati.length || dati.length > MAX_BUSTE) return { error: `Carica da 1 a ${MAX_BUSTE} buste alla volta.` };
  const buste = dati.map(validaBusta).filter((b) => b !== null);
  if (buste.length !== dati.length) return { error: "Una delle buste ha dati non validi: non ho salvato nulla." };
  try {
    await salvaBuste(buste);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/altro/buste-paga");
  return {};
}

export async function eliminaBusta(mese: string, tipo: TipoBusta): Promise<EsitoBuste> {
  await requireWriter();
  if (!/^20\d\d-\d{2}-01$/.test(mese) || !["mensile", "tredicesima", "aggiuntiva"].includes(tipo)) return { error: "Richiesta non valida." };
  try {
    await togliBusta(mese, tipo);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/altro/buste-paga");
  return {};
}
