// iOS 26 non legge più theme-color nelle app installate: dietro ora e batteria mette un
// velo sfocato, che si vedeva come una barra nera, a meno che in cima ci sia un elemento
// fisso, largo quanto lo schermo e con uno sfondo pieno, da cui prende il colore. Questo
// lo è per il sistema ma non disegna nulla (background-clip: text, in globals.css).
export function CimaSchermo() {
  return <div className="app-cima" aria-hidden="true" />;
}
