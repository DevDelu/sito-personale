import "server-only";
import { decryptToken, encryptToken } from "@/lib/agenda/crypto";
import { giorniPrimaISO, oggiItaliaISO } from "@/lib/cron/data-italia";
import { createAdminClient } from "@/lib/supabase/admin";
import { ChiaveGarminRifiutata, leggiGarmin, tokenGarmin } from "./client";
import { unisciGiorni, type GiornoSalute } from "./dati";

export type StatoGarmin = { stato: "connesso" | "scaduto"; prova: boolean; ultimo_sync: string | null };

const manca = (m: string) => /salute_giorni|garmin_collegamento|does not exist|relation|schema cache/i.test(m);

// La chiave non esce mai da qui: alla pagina va solo lo stato.
export async function getSaluteGarmin(da: string, a: string): Promise<{ giorni: GiornoSalute[]; garmin: StatoGarmin | null; mancaTabella: boolean }> {
  const admin = createAdminClient();
  const [g, c] = await Promise.all([
    admin
      .from("salute_giorni")
      .select("data, passi, passi_obiettivo, sonno_min, sonno_profondo_min, sonno_rem_min, battito_riposo, battito_min, battito_max")
      .gte("data", da)
      .lte("data", a)
      .order("data"),
    admin.from("garmin_collegamento").select("stato, prova, ultimo_sync").eq("id", 1).maybeSingle(),
  ]);
  const errore = g.error ?? c.error;
  if (errore) {
    if (manca(errore.message)) return { giorni: [], garmin: null, mancaTabella: true };
    throw new Error(errore.message);
  }
  return { giorni: (g.data ?? []) as GiornoSalute[], garmin: (c.data as StatoGarmin | null) ?? null, mancaTabella: false };
}

// Solo lo stato del collegamento, per Chiavi e collegamenti.
export async function getStatoGarmin(): Promise<{ garmin: StatoGarmin | null; mancaTabella: boolean }> {
  const { data, error } = await createAdminClient().from("garmin_collegamento").select("stato, prova, ultimo_sync").eq("id", 1).maybeSingle();
  if (error) {
    if (manca(error.message)) return { garmin: null, mancaTabella: true };
    throw new Error(error.message);
  }
  return { garmin: (data as StatoGarmin | null) ?? null, mancaTabella: false };
}

// Prova la chiave con Garmin e solo se funziona la salva, cifrata.
export async function collegaGarmin(chiave: string, prova: boolean): Promise<void> {
  await tokenGarmin(chiave);
  const admin = createAdminClient();
  // Collegando il proprio orologio dopo una prova, i dati dell'altra persona vanno via.
  const { error: errProva } = await admin.from("salute_giorni").delete().eq("prova", true);
  if (errProva) throw new Error(errProva.message);
  const { error } = await admin
    .from("garmin_collegamento")
    .upsert({ id: 1, chiave_enc: encryptToken(chiave), stato: "connesso", prova, ultimo_sync: null });
  if (error) throw new Error(error.message);
}

export async function scollegaGarmin(): Promise<void> {
  const admin = createAdminClient();
  const { error: errProva } = await admin.from("salute_giorni").delete().eq("prova", true);
  if (errProva) throw new Error(errProva.message);
  const { error } = await admin.from("garmin_collegamento").delete().eq("id", 1);
  if (error) throw new Error(error.message);
}

// La prima volta quattro settimane (il massimo per i passi), poi gli ultimi 4 giorni:
// l'orologio può scaricare i dati in ritardo. Restituisce quanti giorni ha scritto.
export async function sincronizzaGarmin(): Promise<number> {
  const admin = createAdminClient();
  const { data: c, error } = await admin.from("garmin_collegamento").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!c || c.stato !== "connesso") return 0;
  let token: string;
  try {
    token = await tokenGarmin(decryptToken(c.chiave_enc));
  } catch (e) {
    if (e instanceof ChiaveGarminRifiutata) await admin.from("garmin_collegamento").update({ stato: "scaduto" }).eq("id", 1);
    throw e;
  }
  const oggi = oggiItaliaISO();
  const r = await leggiGarmin(token, giorniPrimaISO(oggi, c.ultimo_sync ? 3 : 27), oggi);
  const giorni = unisciGiorni(r.passi, r.sonno, r.riepiloghi);
  const adesso = new Date().toISOString();
  if (giorni.length) {
    // Un campo che oggi manca non cancella quello già salvato.
    const { data: prima, error: errPrima } = await admin.from("salute_giorni").select("*").in("data", giorni.map((g) => g.data));
    if (errPrima) throw new Error(errPrima.message);
    const vecchi = new Map((prima ?? []).map((p) => [p.data as string, p as Record<string, unknown>]));
    const righe = giorni.map((g) => ({
      ...Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v ?? vecchi.get(g.data)?.[k] ?? null])),
      prova: c.prova,
      aggiornato_il: adesso,
    }));
    const { error: errScrivi } = await admin.from("salute_giorni").upsert(righe, { onConflict: "data" });
    if (errScrivi) throw new Error(errScrivi.message);
  }
  await admin.from("garmin_collegamento").update({ ultimo_sync: adesso }).eq("id", 1);
  return giorni.length;
}
