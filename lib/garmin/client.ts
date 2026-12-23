import "server-only";

// Personal API di Garmin Connect (sola lettura, dati dell'intestatario della chiave):
// https://developer.garmin.com/gc-developer-program/personal/personal-api/
// La chiave si crea su connect.garmin.com → Impostazioni → Personal API Key e si
// scambia con un token di 24 ore. Stessi indirizzi del client ufficiale di Garmin.

const BASE = "https://personal.connectapi.garmin.com";
const TIMEOUT_MS = 15_000;

export class ChiaveGarminRifiutata extends Error {
  constructor() {
    super("Garmin non accetta questa chiave: è sbagliata, scaduta o è stata cancellata.");
    this.name = "ChiaveGarminRifiutata";
  }
}

async function chiama(percorso: string, init: RequestInit): Promise<Response> {
  const res = await fetch(`${BASE}${percorso}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 429) throw new Error("Garmin chiede di aspettare: troppe richieste, riprova più tardi.");
  return res;
}

export async function tokenGarmin(chiave: string): Promise<string> {
  const res = await chiama("/personalapitoken-service/personal-api/personal-api-key/token", {
    method: "POST",
    headers: { Accept: "*/*", Authorization: `ApiKey ${chiave}` },
  });
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new ChiaveGarminRifiutata();
  if (!res.ok) throw new Error(`Garmin non risponde (HTTP ${res.status}).`);
  // La risposta è il token come testo, non un oggetto JSON.
  const token = (await res.text()).trim().replace(/^"|"$/g, "");
  if (token.split(".").length !== 3) throw new Error("Garmin ha risposto in un formato inatteso.");
  return token;
}

async function leggi(percorso: string, token: string): Promise<unknown> {
  const res = await chiama(percorso, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } });
  if (res.status === 204 || res.status === 404) return null; // nessun dato in quei giorni
  if (!res.ok) throw new Error(`Garmin: lettura non riuscita (HTTP ${res.status}).`);
  return res.json();
}

// Passi (massimo 28 giorni per richiesta), sonno e riepilogo col battito.
export async function leggiGarmin(token: string, da: string, a: string) {
  const [passi, sonno, riepiloghi] = await Promise.allSettled([
    leggi(`/usersummary-service/stats/steps/daily/${da}/${a}`, token),
    leggi(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${da}&endDate=${a}`, token),
    leggi(`/usersummary-service/v2/dailysummaries?startDate=${da}&endDate=${a}`, token),
  ]);
  const errori = [passi, sonno, riepiloghi].filter((r) => r.status === "rejected");
  if (errori.length === 3) throw (errori[0] as PromiseRejectedResult).reason;
  for (const e of errori) console.error("[garmin] una lettura non riuscita:", ((e as PromiseRejectedResult).reason as Error).message);
  const v = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return { passi: v(passi), sonno: v(sonno), riepiloghi: v(riepiloghi) };
}
