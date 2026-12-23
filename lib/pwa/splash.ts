// Schermate di avvio iOS (apple-touch-startup-image): sfondo come
// background_color del manifest con l'icona al centro. File statici in
// public/splash/ (generati una tantum, nessun costo a runtime).
// Larghezza/altezza in punti CSS + densità; i file sono in pixel reali.
// VERSIONE nel nome del file: iOS tiene in cache le schermate di avvio per
// URL, quindi con lo stesso nome continuava a mostrare quella vecchia (blu
// scuro) prima dell'avvio animato panna. Quando cambi le immagini, alza la
// versione e rinomina i file; poi Radar va tolto e riaggiunto alla Home.
const VERSIONE = "v2";
export const SPLASH_IPHONE = [
  { w: 375, h: 812, dpr: 3 }, // X, XS, 11 Pro, 12/13 mini
  { w: 390, h: 844, dpr: 3 }, // 12, 13, 14
  { w: 393, h: 852, dpr: 3 }, // 14 Pro, 15, 16
  { w: 428, h: 926, dpr: 3 }, // 12/13 Pro Max, 14 Plus
  { w: 430, h: 932, dpr: 3 }, // 14 Pro Max, 15 Plus/Pro Max
] as const;

export function percorsoSplash(s: { w: number; h: number; dpr: number }): string {
  return `/splash/splash-${VERSIONE}-${s.w * s.dpr}x${s.h * s.dpr}.png`;
}

export function mediaSplash(s: { w: number; h: number; dpr: number }): string {
  return `screen and (device-width: ${s.w}px) and (device-height: ${s.h}px) and (-webkit-device-pixel-ratio: ${s.dpr}) and (orientation: portrait)`;
}

// Nei primi istanti dell'app installata iOS dà alla pagina un'altezza più corta
// (manca la barra di stato, 59pt sui modelli con Dynamic Island) e una safe-area a
// zero, e poi le corregge: qualunque centro calcolato da quei valori saltava mentre
// iOS sfumava dall'immagine statica all'animazione. Il centro è quindi la metà dello
// schermo, che non cambia, meno lo spazio sopra la pagina (solo se la pagina comincia
// sotto l'ora: dipende da come è stata installata l'app). Quello spazio si misura a
// pagina assestata, si ricorda sul telefono e vale dall'avvio dopo.
const CHIAVE_SOPRA = "radar-avvio-sopra";

// Va nello script in testa: serve dal primo fotogramma.
export const SCRIPT_CENTRO_AVVIO =
  `if(navigator.standalone===true&&matchMedia("(orientation: portrait)").matches){var s=document.documentElement.style;s.setProperty("--avvio-centro",screen.height/2+"px");s.setProperty("--avvio-altezza",screen.height+"px");s.setProperty("--avvio-sopra",(parseInt(localStorage.getItem("${CHIAVE_SOPRA}"),10)||0)+"px")}`;

// Spazio tra il bordo alto dello schermo e la pagina. Se la pagina passa sotto l'ora
// (safe-area in alto diversa da zero) comincia già dal bordo.
export function spazioSopra(schermo: number, pagina: number, safeAreaSopra: number): number {
  const s = Math.round(schermo - pagina);
  return safeAreaSopra > 0 || s < 0 || s > 80 ? 0 : s;
}

export function ricordaCentroAvvio() {
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone !== true || !matchMedia("(orientation: portrait)").matches) return;
    const sonda = document.createElement("div");
    sonda.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden";
    document.body.append(sonda);
    const safe = sonda.offsetHeight;
    sonda.remove();
    localStorage.setItem(CHIAVE_SOPRA, String(spazioSopra(screen.height, innerHeight, safe)));
  } catch {
    // Senza localStorage si resta al centro dello schermo.
  }
}
