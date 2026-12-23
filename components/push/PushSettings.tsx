"use client";

import { useCallback, useEffect, useState } from "react";
import { Interruttore } from "@/components/impostazioni/Interruttore";
import { iscrivi, segnaVolute, VAPID_PUBLIC_KEY } from "@/lib/push/iscrizione";

type Stato =
  | "loading"
  | "non_supportato"
  | "ios_non_installata"
  | "server_non_configurato"
  | "permesso_negato"
  | "pronto";

function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function rilevaStato(): Stato {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "non_supportato";
  if (isIos() && !isStandalone()) return "ios_non_installata";
  if (!VAPID_PUBLIC_KEY) return "server_non_configurato";
  if (Notification.permission === "denied") return "permesso_negato";
  return "pronto";
}

export function PushSettings() {
  const [stato, setStato] = useState<Stato>("loading");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  const aggiornaStatoSubscription = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setSubscribed(!!sub);
    } catch {
      setSubscribed(false);
    }
  }, []);

  // Il rilevamento dipende da API solo-browser (navigator, matchMedia,
  // Notification): non calcolabile durante il render (SSR non le ha), va
  // dentro un effetto. La chiamata a setState è annidata in una funzione
  // async invece che diretta nel corpo dell'effetto, stesso pattern di
  // hooks/useWakeLock.ts, per non incorrere nel warning ESLint su setState
  // sincrono dentro un effetto.
  useEffect(() => {
    async function rileva() {
      const esito = rilevaStato();
      setStato(esito);
      if (esito === "pronto") await aggiornaStatoSubscription();
    }
    rileva();
  }, [aggiornaStatoSubscription]);

  // Il permesso va richiesto solo qui, dentro un click esplicito: Safari
  // (e in generale i browser) ignorano o bocciano richieste non partite da
  // un gesto utente diretto.
  async function attiva(): Promise<boolean> {
    if (!VAPID_PUBLIC_KEY) return false;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      // "default" = finestra chiusa senza rispondere: si può richiedere ancora.
      if (permission === "denied") setStato("permesso_negato");
      return false;
    }

    if ((await iscrivi()) === "server_non_configurato") {
      setStato("server_non_configurato");
      return false;
    }
    segnaVolute(true);
    return true;
  }

  async function disattiva(): Promise<boolean> {
    // Scelta esplicita: all'apertura dell'app non si riaccendono da sole.
    segnaVolute(false);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe();
    }
    return true;
  }

  // Si sposta subito al tocco; se l'operazione non riesce torna com'era.
  async function cambia() {
    const accendi = !subscribed;
    setErrore(null);
    setSubscribed(accendi);
    setBusy(true);
    try {
      if (!(await (accendi ? attiva() : disattiva()))) setSubscribed(!accendi);
    } catch (error) {
      setSubscribed(!accendi);
      setErrore((error as Error).message || "Non ha funzionato: riprova.");
    } finally {
      setBusy(false);
    }
  }

  if (stato === "loading") return <p role="status" className="text-[15px] text-muted md:text-sm">Controllo delle notifiche…</p>;

  if (stato === "non_supportato") {
    return <p className="text-[15px] text-muted">Le notifiche push non sono supportate da questo browser.</p>;
  }

  if (stato === "ios_non_installata") {
    return (
      <p className="text-[15px] text-muted">
        Apri Radar in Safari → Condividi → Aggiungi a Home, poi riaprila da lì per attivare le notifiche.
      </p>
    );
  }

  if (stato === "server_non_configurato") {
    return <p className="text-[15px] text-muted">Notifiche non ancora configurate sul server.</p>;
  }

  if (stato === "permesso_negato") {
    return (
      <p className="text-[15px] text-muted">
        Il permesso per le notifiche è stato negato. Riattivalo dalle impostazioni di sistema (su iPhone:
        Impostazioni → Radar → Notifiche) e ricarica questa pagina.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Interruttore etichetta="Notifiche su questo dispositivo" attivo={subscribed} occupato={busy} onCambia={cambia} />
      {errore && (
        <p role="alert" className="text-[15px] text-spesa">
          {errore}
        </p>
      )}
    </div>
  );
}
