"use client";

import { useEffect, useState } from "react";
import { ricordaCentroAvvio } from "@/lib/pwa/splash";
import { LARGHEZZA_SCRITTA, LETTERE_RADAR } from "./scritta-radar";

// Schermata di avvio animata dell'area privata: l'icona di Radar con il
// fascio che ruota e il punto che si accende al passaggio, mentre l'app si
// idrata. Colori del tema chiaro (panna #faf6ee, bordeaux #7e2537 = --accent).
// Stesso sfondo e stessa dimensione dell'icona (108px) delle schermate di
// avvio statiche di iOS (public/splash/, rigenerate con questi colori), così
// all'apertura della PWA l'immagine statica "prende vita" senza salti.
//
// È nell'HTML del server (visibile prima del JS) e sta nel layout privato:
// le navigazioni client-side non la rimostrano, solo un caricamento completo
// (apertura dell'app, ricarica). router.refresh() non la tocca.
//
// Resta almeno DURATA_MINIMA_MS dall'inizio del caricamento (un giro del
// fascio), poi sfuma. Se il JS non arriva mai, un'animazione CSS di riserva
// la nasconde da sola dopo pochi secondi (.avvio-radar in globals.css).
const DURATA_MINIMA_MS = 1100;
const DURATA_USCITA_MS = 320;

type Fase = "visibile" | "uscita" | "finita";

export function AvvioRadar() {
  const [fase, setFase] = useState<Fase>("visibile");

  useEffect(() => {
    const attesa = Math.max(0, DURATA_MINIMA_MS - performance.now());
    const t1 = window.setTimeout(() => setFase("uscita"), attesa);
    const t2 = window.setTimeout(
      () => {
        setFase("finita");
        ricordaCentroAvvio();
      },
      attesa + DURATA_USCITA_MS,
    );
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (fase === "finita") return null;

  return (
    <div
      className={`avvio-radar${fase === "uscita" ? " avvio-radar--uscita" : ""}`}
      role="status"
      aria-label="Caricamento di Radar"
    >
      <div className="avvio-radar__icona">
        <svg className="avvio-radar__logo" width="108" height="108" viewBox="0 0 256 256" aria-hidden="true">
          <defs>
            <radialGradient id="avvio-bg" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#fffdf8" />
              <stop offset="100%" stopColor="#f1e9dc" />
            </radialGradient>
            <radialGradient id="avvio-blip" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#a8394f" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#a8394f" stopOpacity="0" />
            </radialGradient>
            <clipPath id="avvio-disco">
              <circle cx="128" cy="128" r="122" />
            </clipPath>
          </defs>

          <circle cx="128" cy="128" r="128" fill="url(#avvio-bg)" />

          {/* Fascio: spicchi da 8° sempre più tenui dietro il bordo d'attacco,
            che parte in alto (dove sta la tacca più marcata dell'icona). */}
          <g clipPath="url(#avvio-disco)">
            <g className="avvio-radar__fascio">
              {[0.34, 0.26, 0.19, 0.13, 0.08, 0.04].map((opacita, i) => (
                <path
                  key={i}
                  d="M128 128 L128 0 A128 128 0 0 0 110.19 1.25 Z"
                  fill="#7e2537"
                  opacity={opacita}
                  transform={`rotate(${-8 * i} 128 128)`}
                />
              ))}
              <line
                x1="128"
                y1="128"
                x2="128"
                y2="6"
                stroke="#7e2537"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.9"
              />
            </g>
          </g>

          <circle
            className="avvio-radar__onda"
            cx="128"
            cy="128"
            r="52"
            fill="none"
            stroke="#7e2537"
            strokeWidth="4"
          />
          <circle
            cx="128"
            cy="128"
            r="90"
            fill="none"
            stroke="#7e2537"
            strokeWidth="10"
            opacity="0.85"
          />
          <circle
            cx="128"
            cy="128"
            r="52"
            fill="none"
            stroke="#7e2537"
            strokeWidth="7"
            opacity="0.5"
          />
          <line
            x1="128"
            y1="26"
            x2="128"
            y2="50"
            stroke="#7e2537"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.7"
          />
          <line
            x1="128"
            y1="206"
            x2="128"
            y2="230"
            stroke="#7e2537"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.4"
          />
          <line
            x1="26"
            y1="128"
            x2="50"
            y2="128"
            stroke="#7e2537"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.4"
          />
          <line
            x1="206"
            y1="128"
            x2="230"
            y2="128"
            stroke="#7e2537"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.4"
          />

          <g className="avvio-radar__blip">
            <circle cx="168" cy="88" r="26" fill="url(#avvio-blip)" />
            <circle cx="168" cy="88" r="11" fill="#a8394f" />
          </g>
          <circle
            cx="128"
            cy="128"
            r="9"
            fill="#faf6ee"
            stroke="#7e2537"
            strokeWidth="6"
          />
        </svg>
        {/* Lettere separate per l'onda: ognuna si solleva e si schiarisce a turno;
            a riposo la scritta è identica a quella delle schermate statiche di iOS (viewBox: sovrapposizione al pixel). */}
        <svg className="avvio-radar__scritta" width={LARGHEZZA_SCRITTA} height="30" viewBox={`-0.5 -0.1 ${LARGHEZZA_SCRITTA} 30`} aria-hidden="true">
          {LETTERE_RADAR.map((d, i) => (
            <path key={i} d={d} style={{ animationDelay: `calc(var(--avvio-attesa) + ${i * 0.09}s)` }} />
          ))}
        </svg>
      </div>
    </div>
  );
}
