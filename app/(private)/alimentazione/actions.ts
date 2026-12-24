"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireWriter } from "@/lib/supabase/dal";
import { creaPasto, registraPeso } from "@/lib/alimentazione/queries";
import { registraPastoDaTemplate as registraPastoDaTemplateQuery } from "@/lib/alimentazione/template";
import { giornoDaMostrare } from "@/lib/alimentazione/giornate";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { leggiPeso } from "@/lib/alimentazione/peso";
import { colonneMomento, leggiMomento } from "@/lib/alimentazione/momenti";
import type { ComposizioneItem } from "@/lib/alimentazione/types";

// Si torna sulla giornata in cui è finito il pasto, non sempre su oggi.
function dopoAggiunta(data: string): string {
  const oggi = oggiItaliaISO();
  const giorno = giornoDaMostrare(data, oggi);
  return giorno === oggi ? "/alimentazione?added=1" : `/alimentazione?giorno=${giorno}&added=1`;
}

export type AggiungiPastoState = { error?: string } | undefined;

export async function aggiungiPasto(
  _prevState: AggiungiPastoState,
  formData: FormData
): Promise<AggiungiPastoState> {
  await requireWriter();

  const momento = leggiMomento(formData.get("momento"));
  const alimentoId = String(formData.get("alimento_id") ?? "").trim();
  const data = String(formData.get("data") ?? "").trim();
  const quantitaG = Number(String(formData.get("quantita_g") ?? "").replace(",", "."));
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!momento) return { error: "Seleziona un pasto valido." };
  const { tipo_pasto: tipoPasto, momento: quale } = colonneMomento(momento);
  if (!alimentoId) return { error: "Seleziona o crea un alimento." };
  if (!data) return { error: "La data è obbligatoria." };
  if (!Number.isFinite(quantitaG) || quantitaG <= 0) {
    return { error: "La quantità deve essere un numero positivo." };
  }

  try {
    await creaPasto({ data, tipoPasto, momento: quale, alimentoId, quantitaG, note });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/alimentazione");
  redirect(dopoAggiunta(data));
}

export type RegistraPastoDaTemplateState = { error?: string } | undefined;

// Registra in un colpo solo un pasto reale per ogni voce della composizione
// del template del giorno (un solo insert, in
// lib/alimentazione/template.ts): il quick-add continua a funzionare
// invariato per giorni/pasti senza template o per loggare qualcosa fuori
// piano, questa è solo un'alternativa più veloce quando il template combacia.
export async function registraPastoDaTemplate(
  _prevState: RegistraPastoDaTemplateState,
  formData: FormData
): Promise<RegistraPastoDaTemplateState> {
  await requireWriter();

  const momento = leggiMomento(formData.get("momento"));
  const data = String(formData.get("data") ?? "").trim();
  const composizioneRaw = String(formData.get("composizione") ?? "");

  if (!momento) return { error: "Seleziona un pasto valido." };
  const { tipo_pasto: tipoPasto, momento: quale } = colonneMomento(momento);
  if (!data) return { error: "La data è obbligatoria." };

  let composizione: ComposizioneItem[];
  try {
    const parsed = JSON.parse(composizioneRaw);
    if (!Array.isArray(parsed) || parsed.length === 0) throw new Error();
    composizione = parsed.map((r) => {
      const alimentoId = String(r.alimento_id ?? "");
      const quantitaG = Number(r.quantita_g);
      if (!alimentoId || !Number.isFinite(quantitaG) || quantitaG <= 0) throw new Error();
      return { alimento_id: alimentoId, quantita_g: quantitaG };
    });
  } catch {
    return { error: "Composizione del template non valida." };
  }

  try {
    await registraPastoDaTemplateQuery({ data, tipoPasto, momento: quale, composizione });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/alimentazione");
  redirect(dopoAggiunta(data));
}

export type RegistraPesoState = { error?: string } | undefined;

export async function aggiungiPeso(
  _prevState: RegistraPesoState,
  formData: FormData
): Promise<RegistraPesoState> {
  await requireWriter();

  const data = String(formData.get("data") ?? "").trim();
  const pesoKg = leggiPeso(String(formData.get("peso_kg") ?? ""));
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!data) return { error: "La data è obbligatoria." };
  if (pesoKg === null) return { error: "Scrivi il peso in kg, per esempio 72,4." };

  try {
    await registraPeso({ data, pesoKg, note });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/alimentazione");
  revalidatePath("/oggi/salute");
}
