"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Punto } from "./NuovoEventoRapido";

// Riquadro che si apre accanto al punto cliccato, come in Google Calendar. Su
// telefono, o senza un punto, sta al centro. Si chiude con Esc o cliccando fuori.
export function Riquadro({
  punto,
  area,
  etichetta,
  onChiudi,
  children,
}: {
  punto: Punto | null;
  area: "agenda.nuovo-rapido" | "agenda.dettaglio";
  etichetta: string;
  onChiudi: () => void;
  children: React.ReactNode;
}) {
  const pannello = useRef<HTMLDivElement>(null);
  const chiudi = useRef(onChiudi);
  // Su telefono il riquadro si apre al sollevamento del dito, e subito dopo il
  // browser manda i clic "di compatibilità" dello stesso tocco nello stesso punto:
  // cadevano sullo sfondo e lo richiudevano (lampo nero). Vale solo ciò che
  // comincia (pointerdown) dopo l'apertura.
  const toccato = useRef(false);
  const iniziatoFuori = useRef(false);
  // useLayoutEffect posiziona prima del disegno: niente visibility:hidden, che
  // impedirebbe al campo del titolo di prendere il focus.
  const [posizione, setPosizione] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    chiudi.current = onChiudi;
  });

  useLayoutEffect(() => {
    const el = pannello.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const stretto = window.matchMedia("(max-width: 767px)").matches;
    const M = 12;
    const p = punto && !stretto ? punto : { x: (window.innerWidth - width) / 2 - M, y: (window.innerHeight - height) / 2 };
    // A destra del clic se c'è posto, altrimenti a sinistra.
    const left = p.x + M + width + M <= window.innerWidth ? p.x + M : p.x - width - M;
    setPosizione({
      left: Math.max(M, Math.min(left, window.innerWidth - width - M)),
      top: Math.max(M, Math.min(punto && !stretto ? p.y - 40 : p.y, window.innerHeight - height - M)),
    });
  }, [punto]);

  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null;
    const el = pannello.current;
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (prima && document.contains(prima)) prima.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="velo-riquadro fixed inset-0 z-50 max-md:bg-black/40"
      onPointerDownCapture={(e) => {
        toccato.current = true;
        iniziatoFuori.current = e.target === e.currentTarget;
      }}
      onMouseDownCapture={(e) => {
        if (!toccato.current) e.preventDefault();
      }}
      onClickCapture={(e) => {
        // detail 0 = clic da tastiera (Invio nel form).
        if (toccato.current || e.detail === 0) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        if (iniziatoFuori.current && e.target === e.currentTarget) onChiudi();
      }}
    >
      <div
        ref={pannello}
        role="dialog"
        aria-modal="true"
        aria-label={etichetta}
        tabIndex={-1}
        data-fb-area={area}
        className="animate-fade-in fixed flex max-h-[calc(100dvh-24px)] w-[min(380px,calc(100vw-24px))] flex-col gap-3 overflow-y-auto rounded-[22px] border border-[var(--app-hairline)] bg-[var(--app-pannello)] p-4 shadow-2xl backdrop-blur-xl"
        style={{ outline: "none", ...(posizione ?? { left: 0, top: 0 }) }}
      >
        {children}
      </div>
    </div>
  );
}
