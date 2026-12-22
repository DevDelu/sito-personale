"use client";

import { useEffect, type RefObject } from "react";

// Con la tastiera aperta iOS non accorcia la pagina: la fa scorrere verso l'alto,
// e un pannello `fixed` finisce fuori dallo schermo. Qui il pannello segue il
// viewport visibile (visualViewport): sta tutto sopra la tastiera, testata e barra
// di scrittura comprese. A tastiera chiusa tornano le misure del CSS.

const TASTIERA_MINIMA_PX = 120; // sotto, è la barra di Safari che si muove
const MARGINE_PX = 8;

export function useSopraLaTastiera(ref: RefObject<HTMLElement | null>, attivo: boolean) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!attivo || !vv) return;
    const inizioY = window.scrollY;
    let aperta = false;

    const aggiorna = () => {
      const el = ref.current;
      if (!el) return;
      const coperta = window.innerHeight - vv.height;
      const campo = document.activeElement;
      const scrive = campo instanceof HTMLElement && el.contains(campo) && campo.matches("input, textarea");
      // "scrive" conta solo per aprire: toccando Invia il campo perde il fuoco e, se il
      // pannello si spostasse in quel momento, il tocco cadrebbe nel vuoto.
      if ((aperta || scrive) && coperta > TASTIERA_MINIMA_PX) {
        aperta = true;
        el.dataset.tastiera = "true";
        el.style.top = `${Math.round(vv.offsetTop) + MARGINE_PX}px`;
        el.style.bottom = "auto";
        el.style.height = `${Math.round(vv.height) - MARGINE_PX * 2}px`;
      } else if (aperta) {
        aperta = false;
        delete el.dataset.tastiera;
        el.style.top = el.style.bottom = el.style.height = "";
        // iOS può lasciare la pagina sotto spostata.
        window.scrollTo(0, inizioY);
      }
    };

    vv.addEventListener("resize", aggiorna);
    vv.addEventListener("scroll", aggiorna);
    return () => {
      vv.removeEventListener("resize", aggiorna);
      vv.removeEventListener("scroll", aggiorna);
      if (aperta) window.scrollTo(0, inizioY);
    };
  }, [ref, attivo]);
}
