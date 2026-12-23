"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { registraAperturaAssistente, type AperturaAssistente } from "@/lib/assistente/bus";
import { useSopraLaTastiera } from "@/hooks/useSopraLaTastiera";
import st from "./assistente.module.css";

// ParlaConRadar (hook voce, VAD, sintesi) pesa ~30 KB di sorgente: il chunk si
// scarica a browser inattivo, così al tap è già pronto e il microfono parte nel
// gesto (gotcha iOS).
const caricaParla = () => import("@/components/assistente/ParlaConRadar").then((m) => m.ParlaConRadar);
const ParlaConRadar = dynamic(caricaParla);

const DURATA_CHIUSURA_MS = 210;

// Assistente sopra qualsiasi pagina privata, aperto dal pulsante Parla in basso a
// destra o dall'invito "Qualcosa non va?" (lib/assistente/bus.ts). Il pannello
// nasce dal pulsante e si espande al centro come una chat; chiudendolo si
// richiude verso il pulsante, il microfono si spegne e la conversazione si azzera.
export function AssistenteHost() {
  const [apertura, setApertura] = useState<(AperturaAssistente & { chiave: number }) | null>(null);
  const [chiusura, setChiusura] = useState(false);
  const pannelloRef = useRef<HTMLDivElement>(null);
  useSopraLaTastiera(pannelloRef, apertura !== null);

  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2000));
    idle(() => void caricaParla());
  }, []);

  useEffect(() => {
    registraAperturaAssistente((a) => {
      setChiusura(false);
      setApertura({ ...a, chiave: Date.now() });
    });
    return () => registraAperturaAssistente(null);
  }, []);

  const chiudi = useCallback(() => {
    setChiusura(true);
    window.setTimeout(() => {
      setApertura(null);
      setChiusura(false);
    }, DURATA_CHIUSURA_MS);
  }, []);

  // Esc chiude; sotto il pannello la pagina non scorre.
  useEffect(() => {
    if (!apertura) return;
    const tasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi();
    };
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", tasto);
    return () => {
      document.body.style.overflow = prima;
      window.removeEventListener("keydown", tasto);
    };
  }, [apertura, chiudi]);

  if (!apertura) return null;
  return (
    <>
      <div className={st.velo} data-chiusura={chiusura} onClick={chiudi} aria-hidden />
      <div ref={pannelloRef} role="dialog" aria-modal="true" aria-label="Assistente Radar" data-fb-area="shell.assistente" className={st.pannello} data-chiusura={chiusura}>
        <ParlaConRadar
          key={apertura.chiave}
          pagina={apertura.pagina}
          attrito={apertura.attrito}
          avvioAutomatico
          inSheet
          onChiudi={chiudi}
        />
      </div>
    </>
  );
}
