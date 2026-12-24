"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { inserisciNota, salvaBuste, togliBusta, togliNota } from "@/lib/buste-paga/queries";
import type { TipoBusta } from "@/lib/buste-paga/tipi";
import { validaBusta } from "@/lib/buste-paga/valida";

export type EsitoBuste = { error?: string };

const MAX_BUSTE = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function riferimentoValido(mese: unknown, tipo: unknown): boolean {
  return typeof mese === "string" && /^20\d\d-(0[1-9]|1[0-2])-01$/.test(mese) && ["mensile", "tredicesima", "aggiuntiva"].includes(tipo as string);
}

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
  if (!riferimentoValido(mese, tipo)) return { error: "Richiesta non valida." };
  try {
    await togliBusta(mese, tipo);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/altro/buste-paga");
  return {};
}

export async function aggiungiNota(mese: string, tipo: TipoBusta, testo: string): Promise<EsitoBuste> {
  await requireWriter();
  const pulito = typeof testo === "string" ? testo.trim() : "";
  if (!riferimentoValido(mese, tipo)) return { error: "Richiesta non valida." };
  if (!pulito || pulito.length > 500) return { error: "Scrivi una nota (max 500 caratteri)." };
  try {
    await inserisciNota(mese, tipo, pulito);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/altro/buste-paga");
  return {};
}

export async function eliminaNota(id: string): Promise<EsitoBuste> {
  await requireWriter();
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Richiesta non valida." };
  try {
    await togliNota(id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/altro/buste-paga");
  return {};
}
