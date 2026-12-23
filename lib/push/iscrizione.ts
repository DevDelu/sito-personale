"use client";

// Iscrizione alle notifiche di questo dispositivo, usata dall'interruttore in
// Impostazioni e dal controllo a ogni apertura (components/push/PushSempreAttive.tsx).

// NEXT_PUBLIC_*: inlineata a build time. Assente = notifiche non configurate.
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const CHIAVE_VOLUTE = "radar-push"; // "si" | "no": cosa ha scelto Lorenzo su questo dispositivo
const CHIAVE_INVIATA = "radar-push-inviata"; // endpoint e ora dell'ultima registrazione sul server
const RINNOVO_MS = 24 * 60 * 60 * 1000;

function leggi(chiave: string): string | null {
  try {
    return localStorage.getItem(chiave);
  } catch {
    return null;
  }
}
function scrivi(chiave: string, valore: string) {
  try {
    localStorage.setItem(chiave, valore);
  } catch {
    // Senza localStorage si riprova alla prossima apertura.
  }
}

export const segnaVolute = (si: boolean) => scrivi(CHIAVE_VOLUTE, si ? "si" : "no");
export const spenteDaLorenzo = () => leggi(CHIAVE_VOLUTE) === "no";
export const volute = () => leggi(CHIAVE_VOLUTE) === "si";

// applicationServerKey vuole un Uint8Array, PushManager.subscribe() non
// accetta la chiave pubblica VAPID (base64url) come stringa.
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

// Da chiamare col permesso già concesso. `soloSeServe`: non disturba il server se
// questa stessa iscrizione è stata registrata nelle ultime 24 ore.
export async function iscrivi({ soloSeServe = false } = {}): Promise<"ok" | "server_non_configurato"> {
  if (!VAPID_PUBLIC_KEY) return "server_non_configurato";
  const reg = await navigator.serviceWorker.ready;
  const esistente = await reg.pushManager.getSubscription();
  const sub =
    esistente ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));

  const [endpoint, quando] = (leggi(CHIAVE_INVIATA) ?? "").split("|");
  if (soloSeServe && endpoint === sub.endpoint && Date.now() - Number(quando) < RINNOVO_MS) return "ok";

  // Se il server non la salva, un'iscrizione nuova va tolta anche dal browser:
  // altrimenti risulterebbe "attiva" senza che arrivi mai nulla.
  let res: Response;
  try {
    res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
  } catch (error) {
    if (!esistente) await sub.unsubscribe();
    throw error;
  }
  if (!res.ok && !esistente) await sub.unsubscribe();
  if (res.status === 503) return "server_non_configurato";
  if (!res.ok) throw new Error("Non sono riuscito ad attivare le notifiche: riprova.");
  scrivi(CHIAVE_INVIATA, `${sub.endpoint}|${Date.now()}`);
  return "ok";
}
