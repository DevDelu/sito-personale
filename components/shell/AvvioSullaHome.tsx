"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { HOME, SEGNO_NOTIFICA, vaiAllaHome } from "@/lib/shell/avvio";

const CHIAVE = "radar-avviata";

function installata(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Apre l'app installata sempre sulla home Oggi (vedi lib/shell/avvio.ts):
// alla prima apertura (sessionStorage vuoto = app appena lanciata) e al
// ritorno dopo mezz'ora in background. Nessun output.
export function AvvioSullaHome() {
  const router = useRouter();

  useEffect(() => {
    let nascostaDa: number | null = null;
    try {
      if (!sessionStorage.getItem(CHIAVE)) {
        sessionStorage.setItem(CHIAVE, "1");
        const hash = window.location.hash;
        if (hash === SEGNO_NOTIFICA) history.replaceState(null, "", window.location.pathname + window.location.search);
        if (vaiAllaHome({ installata: installata(), path: window.location.pathname, hash, motivo: "apertura" })) router.replace(HOME);
      }
    } catch {
      // sessionStorage non disponibile: nessun reindirizzamento.
    }
    // Notifica toccata con l'app già aperta: la pagina la chiede il service worker.
    let daNotificaAl = 0;
    const daNotifica = (e: MessageEvent) => {
      if (e.data?.tipo !== "apri-pagina" || typeof e.data.url !== "string" || !/^\/(?!\/)/.test(e.data.url)) return;
      daNotificaAl = Date.now();
      e.ports[0]?.postMessage("ok");
      router.push(e.data.url.replace(SEGNO_NOTIFICA, ""));
    };
    navigator.serviceWorker?.addEventListener("message", daNotifica);
    const cambio = () => {
      if (document.visibilityState === "hidden") {
        nascostaDa = Date.now();
        return;
      }
      if (nascostaDa === null) return;
      const assenteDaMs = Date.now() - nascostaDa;
      nascostaDa = null;
      if (Date.now() - daNotificaAl < 5000) return;
      if (vaiAllaHome({ installata: installata(), path: window.location.pathname, hash: window.location.hash, motivo: "ritorno", assenteDaMs })) {
        router.replace(HOME);
      }
    };
    document.addEventListener("visibilitychange", cambio);
    return () => {
      document.removeEventListener("visibilitychange", cambio);
      navigator.serviceWorker?.removeEventListener("message", daNotifica);
    };
    // Solo all'avvio: il pathname non deve rilanciare l'effetto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
