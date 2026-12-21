// La nota del giorno è HTML (editor contentEditable con grassetto, corsivo,
// sottolineato ed elenchi). Prima di salvarla e prima di rimetterla nella
// pagina si tengono solo questi tag, senza nessun attributo: niente script,
// immagini, link o eventi (onclick, onerror...) anche se nel testo arrivassero
// da un incolla o da un'altra fonte. Tutto il resto diventa testo.
const TAG_AMMESSI = new Set(["b", "strong", "i", "em", "u", "ul", "ol", "li", "br", "div", "p", "span"]);
const TAG_VUOTI = new Set(["br"]);

function escapeTesto(t: string): string {
  return t.replace(/&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Il contenuto di questi tag non è testo della nota: si butta tutto.
const BLOCCHI_SCARTATI = /<(script|style|iframe|object|embed|template|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

export function pulisciNotaHtml(html: string): string {
  if (!html) return "";
  const senzaBlocchi = html.replace(/<!--[\s\S]*?-->/g, "").replace(BLOCCHI_SCARTATI, "");
  let out = "";
  let ultimo = 0;
  const reTag = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;
  for (let m = reTag.exec(senzaBlocchi); m; m = reTag.exec(senzaBlocchi)) {
    out += escapeTesto(senzaBlocchi.slice(ultimo, m.index));
    ultimo = m.index + m[0].length;
    const chiusura = m[1] === "/";
    const nome = m[2].toLowerCase();
    if (!TAG_AMMESSI.has(nome)) continue;
    if (TAG_VUOTI.has(nome)) {
      if (!chiusura) out += `<${nome}>`;
      continue;
    }
    out += chiusura ? `</${nome}>` : `<${nome}>`;
  }
  out += escapeTesto(senzaBlocchi.slice(ultimo));
  return out;
}
