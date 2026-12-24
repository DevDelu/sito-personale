"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft } from "lucide-react";

// Comandi uguali in tutta l'area privata (scelta di Lorenzo, 24/12/2026): si torna
// indietro in alto a sinistra e si conferma in basso a destra, nei fogli e nelle pagine.

export function TestataFoglio({
  titolo,
  onIndietro,
  children,
}: {
  titolo: React.ReactNode;
  onIndietro: () => void;
  // Un comando a destra del titolo, se serve.
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onIndietro} aria-label="Indietro" className="foglio-indietro">
        <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
      </button>
      <h2 className="min-w-0 flex-1 text-[20px] leading-tight break-words">{titolo}</h2>
      {children}
    </div>
  );
}

// Resta in vista in fondo al foglio anche quando il contenuto scorre. Un comando che
// elimina va per primo, con `mr-auto`: finisce a sinistra, lontano dalla conferma.
export function PiedeFoglio({ children }: { children: React.ReactNode }) {
  return <div className="foglio-piede">{children}</div>;
}

// Conferma di una pagina con un modulo: su telefono sta ferma in basso a destra, al posto
// del pulsante Parla (nascosto da globals.css), e con la tastiera aperta le sale sopra.
export function BarraConferma({ children }: { children: React.ReactNode }) {
  const barra = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const aggiorna = () => {
      const coperta = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      barra.current?.style.setProperty("--tastiera", `${coperta > 80 ? coperta : 0}px`);
    };
    aggiorna();
    vv.addEventListener("resize", aggiorna);
    vv.addEventListener("scroll", aggiorna);
    return () => {
      vv.removeEventListener("resize", aggiorna);
      vv.removeEventListener("scroll", aggiorna);
    };
  }, []);
  return (
    <div ref={barra} className="barra-conferma">
      {children}
    </div>
  );
}
