"use client";

import { useEffect } from "react";
import { CHIAVE_TEMA_APP, prossimoCambio, temaApp } from "@/lib/shell/tema";
import { syncThemeColorMeta } from "@/lib/theme-color";

function leggi(chiave: string): string | null {
  try {
    return localStorage.getItem(chiave);
  } catch {
    return null;
  }
}

// Tiene il tema giusto mentre Radar è aperto: al cambio (alba o tramonto) e quando si
// torna sull'app. All'apertura ci pensa già lo script in testa (lib/shell/tema.ts).
export function TemaAutomatico() {
  // Cambiando pagina Next riscrive theme-color con il colore del tema di sistema (anche
  // qualche istante dopo, se la pagina arriva a pezzi): di sera, col telefono in chiaro,
  // in alto ricompariva una fascia panna. Si corregge appena succede.
  useEffect(() => {
    const guarda = new MutationObserver(syncThemeColorMeta);
    guarda.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    return () => guarda.disconnect();
  }, []);
  useEffect(() => {
    let sveglia = 0;
    const applica = () => {
      const ora = Date.now();
      const tema = temaApp(ora, leggi(CHIAVE_TEMA_APP));
      if (document.documentElement.getAttribute("data-theme") !== tema) {
        document.documentElement.setAttribute("data-theme", tema);
        window.setTimeout(syncThemeColorMeta, 160);
      }
      window.clearTimeout(sveglia);
      sveglia = window.setTimeout(applica, prossimoCambio(ora) - ora + 1000);
    };
    const visibile = () => {
      if (document.visibilityState === "visible") applica();
    };
    applica();
    document.addEventListener("visibilitychange", visibile);
    return () => {
      window.clearTimeout(sveglia);
      document.removeEventListener("visibilitychange", visibile);
      // Uscendo verso l'area pubblica torna la sua regola.
      document.documentElement.setAttribute("data-theme", leggi("theme") ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    };
  }, []);
  return null;
}
