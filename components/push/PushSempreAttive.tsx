"use client";

import { useEffect } from "react";
import { iscrivi, segnaVolute, spenteDaLorenzo, volute } from "@/lib/push/iscrizione";
import { mostraToast } from "@/lib/toast/bus";

// Le notifiche si attivano una volta sola. A ogni apertura dell'app, se il permesso
// c'è, si controlla in silenzio che l'iscrizione esista ancora e che il server abbia
// quella giusta: iOS a volte la perde o la cambia, e gli avvisi partivano verso
// un'installazione vecchia. Se iOS ha tolto anche il permesso serve un tocco (regola
// di Apple): lo si chiede con un avviso, senza passare da Impostazioni.
export function PushSempreAttive() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (spenteDaLorenzo()) return;
    if (Notification.permission === "granted") {
      iscrivi({ soloSeServe: true })
        .then((esito) => {
          if (esito === "ok") segnaVolute(true);
        })
        .catch(() => {}); // si riprova alla prossima apertura
      return;
    }
    if (Notification.permission !== "default" || !volute()) return;
    const t = window.setTimeout(() => {
      mostraToast({
        testo: "iPhone ha spento le notifiche",
        durataMs: 12000,
        azione: {
          etichetta: "Riattiva",
          onClick: () => {
            void Notification.requestPermission()
              .then((p) => (p === "granted" ? iscrivi() : null))
              .then((esito) => esito === "ok" && mostraToast({ testo: "Notifiche attive" }))
              .catch(() => mostraToast({ testo: "Non ha funzionato: riprova da Impostazioni" }));
          },
        },
      });
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
