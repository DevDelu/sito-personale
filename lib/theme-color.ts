// Aggiorna i tag <meta name="theme-color"> con il colore di sfondo
// realmente in uso (letto dal DOM, non un valore fisso duplicato altrove):
// così l'area di sistema del browser (dietro notch/Dynamic Island, la
// fascia rivelata dal rubber-band scroll) combacia sempre con lo sfondo
// della pagina, sia sul sito pubblico (.site-public ha una palette diversa
// dalla dashboard privata) sia dopo un cambio di tema manuale.
export function syncThemeColorMeta() {
  if (typeof document === "undefined") return;
  const scope =
    document.querySelector<HTMLElement>(".site-public") ?? document.querySelector<HTMLElement>(".app-shell") ?? document.body;
  // Area privata: il token, non lo sfondo calcolato, che durante il cambio di tema è a metà strada.
  const stile = getComputedStyle(scope);
  const color = (scope.classList.contains("app-shell") && stile.getPropertyValue("--background").trim()) || stile.backgroundColor;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    // Solo se cambia: TemaAutomatico osserva questi tag, riscriverli sempre sarebbe un ciclo.
    if (meta.getAttribute("content") !== color) meta.setAttribute("content", color);
  });
}
