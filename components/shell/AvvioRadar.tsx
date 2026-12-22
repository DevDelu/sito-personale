"use client";

import { useEffect, useState } from "react";

// Schermata di avvio animata dell'area privata: lo stesso radar dell'icona
// (app/icon.svg, app/apple-icon.png) sullo stesso sfondo bordeaux, che passa anche
// dentro il cerchio. Il primo fotogramma è identico alle schermate statiche di iOS
// (public/splash/): il fascio parte da dove sta fermo lì, così l'immagine statica
// "prende vita" senza salti. Se cambi qualcosa qui, rigenera anche quelle.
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
      () => setFase("finita"),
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
        <svg width="108" height="108" viewBox="0 0 256 256" aria-hidden="true">
          <defs>
            <linearGradient id="avvio-rosso" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e8637d" />
              <stop offset="100%" stopColor="#b5344f" />
            </linearGradient>
            <radialGradient id="avvio-blip">
              <stop offset="0%" stopColor="#ff8fa5" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#ff8fa5" stopOpacity="0" />
            </radialGradient>
            <clipPath id="avvio-disco">
              <circle cx="128" cy="128" r="86" />
            </clipPath>
          </defs>

          <path
            d="M128 22V34M128 222V234M22 128H34M222 128H234"
            stroke="#e05a75"
            strokeWidth="9"
            strokeLinecap="round"
          />

          {/* Fascio: spicchi da 8° sempre più tenui dietro il bordo d'attacco. */}
          <g clipPath="url(#avvio-disco)">
            <g className="avvio-radar__fascio">
              {[0.5, 0.39, 0.29, 0.2, 0.12, 0.06].map((opacita, i) => (
                <path
                  key={i}
                  d="M128 128 L128 0 A128 128 0 0 0 110.19 1.25 Z"
                  fill="#e8718a"
                  opacity={opacita}
                  transform={`rotate(${-8 * i} 128 128)`}
                />
              ))}
              <line x1="128" y1="128" x2="128" y2="42" stroke="#f08aa0" strokeWidth="5" strokeLinecap="round" />
            </g>
            <circle
              className="avvio-radar__onda"
              cx="128"
              cy="128"
              r="52"
              fill="none"
              stroke="#e8718a"
              strokeWidth="4"
            />
          </g>

          <circle cx="128" cy="128" r="91" fill="none" stroke="url(#avvio-rosso)" strokeWidth="11" />
          <circle cx="128" cy="128" r="52" fill="none" stroke="#e8718a" strokeWidth="7" opacity="0.6" />
          <g className="avvio-radar__blip">
            <circle cx="168" cy="88" r="26" fill="url(#avvio-blip)" />
            <circle cx="168" cy="88" r="11.5" fill="#fbeee0" />
          </g>
          <circle cx="128" cy="128" r="11" fill="#fbeee0" />
        </svg>
        <span className="avvio-radar__scritta" aria-hidden="true">
          {/* Lettere separate per l'onda: ognuna si solleva e si schiarisce
              a turno; a riposo la scritta è identica a quella delle
              schermate statiche di iOS. */}
          {"Radar".split("").map((lettera, i) => (
            <span key={i} style={{ animationDelay: `calc(var(--avvio-attesa) + ${i * 0.09}s)` }}>
              {lettera}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
