"use client";

import { useEffect, useRef } from "react";
import { disegna } from "@/lib/allenamento/figure";
import { figuraDi } from "@/lib/allenamento/consigli";
import s from "./guidata.module.css";

const FOTOGRAMMA_MS = 33;
const FERMO_A = 0.7;

// L'omino che fa il movimento (o il volto, o il respiro). Si disegna solo se è sullo
// schermo, e si ferma mentre si scorre come le altre animazioni (PausaScorrimento).
// Con "Riduci movimento" resta ferma, tranne il respiro guidato, che è l'esercizio.
export function Figura({ nome, className = "" }: { nome: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const chiave = figuraDi(nome);

  useEffect(() => {
    const svg = ref.current;
    if (!svg || !chiave) return;
    // Solo stringhe SVG scritte in lib/allenamento/figure.ts: nessun dato esterno.
    const disegnaA = (sec: number) => {
      svg.innerHTML = disegna(chiave, sec);
    };
    disegnaA(FERMO_A);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && chiave !== "mrespiro") return;
    let richiesta = 0;
    let ultimo = 0;
    const giro = (ora: number) => {
      richiesta = requestAnimationFrame(giro);
      if (ora - ultimo < FOTOGRAMMA_MS || svg.style.getPropertyValue("--vivo") === "paused") return;
      ultimo = ora;
      disegnaA(ora / 1000);
    };
    const vista = new IntersectionObserver(([v]) => {
      cancelAnimationFrame(richiesta);
      if (v.isIntersecting) richiesta = requestAnimationFrame(giro);
    });
    vista.observe(svg);
    return () => {
      vista.disconnect();
      cancelAnimationFrame(richiesta);
    };
  }, [chiave]);

  if (!chiave) return null;
  return (
    <svg
      ref={ref}
      data-anima
      viewBox="0 0 200 178"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={`Movimento: ${nome}`}
      className={`${s.figura} ${className}`}
    />
  );
}
