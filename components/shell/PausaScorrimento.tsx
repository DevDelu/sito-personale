"use client";

import { useEffect } from "react";

const RIPRESA_MS = 160;

// Mentre si scorre, le animazioni continue dentro [data-anima] (cerchi, bolle, faccine,
// cielo) si fermano e poi riprendono da dove erano: lo scorrimento resta a 60 fotogrammi
// anche su un telefono lento. Le regole CSS usano `animation-play-state: var(--vivo, running)`.
export function PausaScorrimento() {
  useEffect(() => {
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
    // iOS applica :active (il bagliore di quando si preme, globals.css) solo se la
    // pagina ascolta il tocco.
    const tocco = () => {};
    window.addEventListener("scroll", scorre, { passive: true });
    document.addEventListener("touchstart", tocco, { passive: true });
    return () => {
      window.removeEventListener("scroll", scorre);
      document.removeEventListener("touchstart", tocco);
      window.clearTimeout(ripresa);
    };
  }, []);
  return null;
}
