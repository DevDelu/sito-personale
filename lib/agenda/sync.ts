import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { corpoCompleanno } from "@/lib/agenda/compleanni-google";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { decryptToken, encryptToken } from "@/lib/agenda/crypto";
import { aGruppi, pianificaPull, type RigaLocale } from "@/lib/agenda/pianifica-pull";
import type { Evento } from "@/lib/agenda/types";
import { tokenDaSalvare, verificaScrittura } from "@/lib/agenda/sync-token";
import {
  GoogleReauthRequiredError,
  pullGoogleEvents,
  pushEventToGoogle,
  refreshAccessToken,
  scriviCompleannoSuGoogle,
} from "@/lib/agenda/google-client";

export class GoogleNotConnectedError extends Error {
  constructor() {
    super("Google non è collegato.");
    this.name = "GoogleNotConnectedError";
  }
}

export type SyncResult = {
  pull: { totale: number; errori: string[] };
  push: { totale: number; errori: string[] };
};

// Token valido e riga di integrazione. Lancia GoogleNotConnectedError o
// GoogleReauthRequiredError (che segna anche lo stato "scaduto").
async function apriGoogle() {
  const admin = createAdminClient();
  const { data: integrazione, error: integrError } = await admin
    .from("integrazione_google")
    .select("*")
    .limit(1)
    .maybeSingle();
  if (integrError) throw new Error(integrError.message);
  if (!integrazione || integrazione.stato !== "connesso" || !integrazione.refresh_token_enc) {
    throw new GoogleNotConnectedError();
  }

  let accessToken: string;
  try {
    const refreshToken = decryptToken(integrazione.refresh_token_enc);
    const tokens = await refreshAccessToken(refreshToken);
    accessToken = tokens.access_token;
  } catch (e) {
    if (e instanceof GoogleReauthRequiredError) {
      await admin.from("integrazione_google").update({ stato: "scaduto" }).eq("id", integrazione.id);
    }
    throw e;
  }
  return { admin, integrazione, accessToken };
}

async function inviaRiga(admin: ReturnType<typeof createAdminClient>, evento: Evento, accessToken: string): Promise<void> {
  const googleId = await pushEventToGoogle(
    {
      google_event_id: evento.google_event_id,
      titolo: evento.titolo,
      descrizione: evento.descrizione,
      luogo: evento.luogo,
      data_inizio: evento.data_inizio,
      data_fine: evento.data_fine,
      tutto_il_giorno: evento.tutto_il_giorno,
    },
    accessToken
  );
  verificaScrittura(
    await admin.from("eventi").update({ google_event_id: googleId, sync_status: "synced" }).eq("id", evento.id)
  );
}

// Manda subito a Google un solo evento appena creato (assistente), senza una sync
// intera: due conferme vicine farebbero partire due sync e un doppione su Google.
export async function inviaEventoAGoogle(id: string): Promise<void> {
  const { admin, accessToken } = await apriGoogle();
  const { data, error } = await admin.from("eventi").select("*").eq("id", id).eq("sync_status", "pending_push").maybeSingle();
  if (error) throw new Error(error.message);
  if (data) await inviaRiga(admin, data as Evento, accessToken);
}

// Motore di sync condiviso da POST /api/agenda/sync (on-demand, autenticato
// da sessione utente) e GET /api/agenda/cron-sync (notturno, autenticato da
// CRON_SECRET): stessa logica pull+push, un solo posto da mantenere. Lancia
// GoogleNotConnectedError o GoogleReauthRequiredError (quest'ultima aggiorna
// anche `integrazione_google.stato` a "scaduto" prima di rilanciare), così i
// chiamanti possono distinguere i due casi da un errore generico.
export async function runGoogleSync(): Promise<SyncResult> {
  const { admin, integrazione, accessToken } = await apriGoogle();

  // --- Pull ---
  let pull = await pullGoogleEvents(accessToken, integrazione.calendar_sync_token);
  const syncCompleta = !integrazione.calendar_sync_token || Boolean(pull.fullResyncRichiesto);
  if (pull.fullResyncRichiesto) {
    pull = await pullGoogleEvents(accessToken, null);
  }

  const pullErrori: string[] = [];
  const locali: RigaLocale[] = [];
  for (const ids of aGruppi([...new Set(pull.eventi.map((e) => e.google_event_id))], 100)) {
    const lettura = await admin
      .from("eventi")
      .select("google_event_id, sync_status, titolo, descrizione, luogo, data_inizio, data_fine, tutto_il_giorno")
      .in("google_event_id", ids);
    // Senza sapere cosa c'è già (e cosa aspetta l'invio) non si scrive nulla: si riprova al giro dopo.
    verificaScrittura(lettura);
    locali.push(...((lettura.data ?? []) as RigaLocale[]));
  }

  const piano = pianificaPull(pull.eventi, locali);
  for (const ids of aGruppi(piano.cancella, 100)) {
    const { error } = await admin.from("eventi").delete().in("google_event_id", ids);
    if (error) pullErrori.push(error.message);
  }
  for (const righe of aGruppi(piano.scrivi, 200)) {
    const { error } = await admin.from("eventi").upsert(righe, { onConflict: "google_event_id" });
    if (!error) continue;
    // Una riga rifiutata blocca tutto il gruppo: si riprova una per una.
    for (const riga of righe) {
      const uno = await admin.from("eventi").upsert(riga, { onConflict: "google_event_id" });
      if (uno.error) pullErrori.push(uno.error.message);
    }
  }

  // --- Push ---
  const { data: daPushare, error: pushSelectError } = await admin
    .from("eventi")
    .select("*")
    .eq("sync_status", "pending_push");
  if (pushSelectError) throw new Error(pushSelectError.message);

  const pushErrori: string[] = [];
  for (const evento of daPushare ?? []) {
    try {
      await inviaRiga(admin, evento as Evento, accessToken);
    } catch (e) {
      pushErrori.push((e as Error).message);
    }
  }

  // --- Compleanni verso Google (colonna google_il, migration 045) ---
  const { data: compleanni, error: compleanniError } = await admin
    .from("compleanni")
    .select("id, nome, giorno, mese, anno")
    .is("google_il", null);
  // Senza la migration la sync degli eventi va avanti lo stesso.
  if (compleanniError) console.error("Agenda: compleanni non sincronizzati.", compleanniError.message);
  const anno = Number(oggiItaliaISO().slice(0, 4));
  for (const c of compleanni ?? []) {
    try {
      await scriviCompleannoSuGoogle(corpoCompleanno(c, anno), accessToken);
      verificaScrittura(await admin.from("compleanni").update({ google_il: new Date().toISOString() }).eq("id", c.id));
    } catch (e) {
      pushErrori.push((e as Error).message);
    }
  }

  const salvataggio = await admin
    .from("integrazione_google")
    .update({
      ultimo_sync: new Date().toISOString(),
      calendar_sync_token: tokenDaSalvare(
        pullErrori.length,
        pull.nextSyncToken,
        integrazione.calendar_sync_token,
        syncCompleta
      ),
      access_token_enc: encryptToken(accessToken),
    })
    .eq("id", integrazione.id);
  verificaScrittura(salvataggio);

  return {
    pull: { totale: pull.eventi.length, errori: pullErrori },
    push: { totale: (daPushare ?? []).length + (compleanni ?? []).length, errori: pushErrori },
  };
}
