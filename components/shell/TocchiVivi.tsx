"use client";

import { useEffect } from "react";

// Un cerchio che si allarga dove si tocca un comando, in tutta l'area privata. È un
// solo elemento riusato, mosso dal browser con transform e opacity: niente stato
// React, niente ricalcoli della pagina.
//
// Mentre si scorre, le animazioni continue dentro [data-anima] (cerchi, bolle, faccine,
// cielo) si fermano e poi riprendono da dove erano: lo scorrimento resta a 60 fotogrammi
// anche su un telefono lento. Le regole CSS usano `animation-play-state: var(--vivo, running)`.
const RIPRESA_MS = 160;
const COMANDI = "button, a[href], [role='button'], summary, select, label";

export function TocchiVivi() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cerchio = document.createElement("span");
    cerchio.className = "tocco-vivo";
    cerchio.setAttribute("aria-hidden", "true");
    document.querySelector(".app-shell")?.append(cerchio);
    let giro: Animation | null = null;
    const tocco = (e: MouseEvent) => {
      // detail 0 = tastiera o clic da codice: nessun punto da cui partire.
      if (e.detail === 0 || !(e.target instanceof Element) || !e.target.closest(COMANDI)) return;
      giro?.cancel();
      const dove = `translate(${e.clientX - 28}px, ${e.clientY - 28}px)`;
      giro = cerchio.animate(
        [
          { transform: `${dove} scale(0.25)`, opacity: 0.42 },
          { transform: `${dove} scale(1.9)`, opacity: 0 },
        ],
        { duration: 480, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }
      );
    };
    document.addEventListener("click", tocco, { capture: true, passive: true });

    let ferme: HTMLElement[] = [];
    let ripresa = 0;
    const scorre = () => {
      if (!ferme.length) {
        ferme = [...document.querySelectorAll<HTMLElement>("[data-anima]")];
        for (const el of ferme) el.style.setProperty("--vivo", "paused");
      }
      window.clearTimeout(ripresa);
      ripresa = window.setTimeout(() => {
        for (const el of ferme) el.style.removeProperty("--vivo");
        ferme = [];
      }, RIPRESA_MS);
    };
    window.addEventListener("scroll", scorre, { passive: true });
    return () => {
      window.removeEventListener("scroll", scorre);
      window.clearTimeout(ripresa);
      document.removeEventListener("click", tocco, { capture: true });
      cerchio.remove();
    };
  }, []);
  return null;
}
