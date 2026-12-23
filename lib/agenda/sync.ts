import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { corpoCompleanno } from "@/lib/agenda/compleanni-google";
import { oggiItaliaISO } from "@/lib/cron/data-italia";
import { decryptToken, encryptToken } from "@/lib/agenda/crypto";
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

// Gli eventi creati da Radar hanno come id Google l'uuid senza trattini.
function uuidDaIdGoogle(id: string): string {
  const m = /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/.exec(id);
  return m ? `,id.eq.${m.slice(1).join("-")}` : "";
}

// Manda un evento a Google e lo segna sincronizzato. Se nel frattempo è stato
// modificato (updated_at diverso) resta in attesa, così la modifica non si perde.
async function inviaEvento(admin: ReturnType<typeof createAdminClient>, evento: Evento, accessToken: string): Promise<void> {
  const googleId = await pushEventToGoogle(evento, accessToken);
  const { data, error } = await admin
    .from("eventi")
    .update({ google_event_id: googleId, sync_status: "synced" })
    .eq("id", evento.id)
    .eq("updated_at", evento.updated_at)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) verificaScrittura(await admin.from("eventi").update({ google_event_id: googleId }).eq("id", evento.id));
}

export type EsitoGoogle = "inviato" | "scollegato" | "non-riuscito";

// Subito dopo aver creato o modificato un evento: solo quell'evento, senza
// aspettare la sync notturna. Non lancia mai: se non riesce l'evento resta
// pending_push e ci riprova la sync.
export async function inviaSubitoAGoogle(id: string): Promise<EsitoGoogle> {
  try {
    const admin = createAdminClient();
    const [evento, integrazione] = await Promise.all([
      admin.from("eventi").select("*").eq("id", id).maybeSingle(),
      admin.from("integrazione_google").select("id, stato, refresh_token_enc").limit(1).maybeSingle(),
    ]);
    if (evento.error || !evento.data) return "non-riuscito";
    if (integrazione.data?.stato !== "connesso" || !integrazione.data.refresh_token_enc) return "scollegato";
    let accessToken: string;
    try {
      accessToken = (await refreshAccessToken(decryptToken(integrazione.data.refresh_token_enc))).access_token;
    } catch (e) {
      if (!(e instanceof GoogleReauthRequiredError)) throw e;
      await admin.from("integrazione_google").update({ stato: "scaduto" }).eq("id", integrazione.data.id);
      return "scollegato";
    }
    await inviaEvento(admin, evento.data as Evento, accessToken);
    return "inviato";
  } catch (e) {
    console.error("Agenda: invio immediato a Google non riuscito.", (e as Error).message);
    return "non-riuscito";
  }
}

// Motore di sync condiviso da POST /api/agenda/sync (on-demand, autenticato
// da sessione utente) e GET /api/agenda/cron-sync (notturno, autenticato da
// CRON_SECRET): stessa logica pull+push, un solo posto da mantenere. Lancia
// GoogleNotConnectedError o GoogleReauthRequiredError (quest'ultima aggiorna
// anche `integrazione_google.stato` a "scaduto" prima di rilanciare), così i
// chiamanti possono distinguere i due casi da un errore generico.
export async function runGoogleSync(): Promise<SyncResult> {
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

  // --- Pull ---
  let pull = await pullGoogleEvents(accessToken, integrazione.calendar_sync_token);
  const syncCompleta = !integrazione.calendar_sync_token || Boolean(pull.fullResyncRichiesto);
  if (pull.fullResyncRichiesto) {
    pull = await pullGoogleEvents(accessToken, null);
  }

  const pullErrori: string[] = [];
  for (const ev of pull.eventi) {
    try {
      if (ev.cancellato) {
        verificaScrittura(await admin.from("eventi").delete().eq("google_event_id", ev.google_event_id));
        continue;
      }

      const lettura = await admin
        .from("eventi")
        .select("id, sync_status")
        // Anche per id: un evento appena creato da Radar può arrivare qui prima
        // che la riga abbia il suo google_event_id, e nascerebbe un doppione.
        .or(`google_event_id.eq.${ev.google_event_id}${uuidDaIdGoogle(ev.google_event_id)}`)
        .limit(1)
        .maybeSingle();
      // Se la lettura fallisce non si sa se l'evento esiste (né se ha
      // modifiche in attesa di invio): meglio riprovare al giro dopo.
      verificaScrittura(lettura);
      const locale = lettura.data;

      // Conflict resolution last-write-wins: una riga locale ancora da
      // pushare (pending_push) rappresenta una modifica più recente non
      // ancora propagata — vince lei, verrà ripropagata a Google nella fase
      // di push qui sotto invece di essere sovrascritta ora dal pull.
      if (locale && locale.sync_status === "pending_push") continue;

      const riga = {
        titolo: ev.titolo,
        descrizione: ev.descrizione,
        luogo: ev.luogo,
        data_inizio: ev.data_inizio,
        data_fine: ev.data_fine,
        tutto_il_giorno: ev.tutto_il_giorno,
        google_event_id: ev.google_event_id,
        source: "google_sync" as const,
        sync_status: "synced" as const,
      };

      if (locale) {
        verificaScrittura(await admin.from("eventi").update(riga).eq("id", locale.id));
      } else {
        verificaScrittura(await admin.from("eventi").insert(riga));
      }
    } catch (e) {
      pullErrori.push((e as Error).message);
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
      await inviaEvento(admin, evento, accessToken);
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

  await admin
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

  return {
    pull: { totale: pull.eventi.length, errori: pullErrori },
    push: { totale: (daPushare ?? []).length + (compleanni ?? []).length, errori: pushErrori },
  };
}
