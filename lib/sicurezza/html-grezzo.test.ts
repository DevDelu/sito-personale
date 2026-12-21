// Il testo che arriva da Groq (assistente), da Telegram, dalle note, dagli import
// e dal database si mostra come testo: React lo scappa da solo. L'unico modo di
// iniettare HTML è dangerouslySetInnerHTML, ammesso solo in questi punti
// controllati. Un uso nuovo fa fallire il test: va ripulito e aggiunto qui.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RADICE = join(import.meta.dirname, "../..");
const CARTELLE = ["app", "components", "hooks", "lib"];
const AMMESSI: Record<string, string> = {
  // JSON-LD scritto da noi, serializzato con jsonLdSicuro().
  "app/[locale]/page.tsx": "JSON-LD",
  "app/[locale]/progetti/[slug]/page.tsx": "JSON-LD",
  // Script statico del tema, nessun dato esterno.
  "components/inline-script.tsx": "script del tema",
  // Nota del giorno: passa sempre da pulisciNotaHtml().
  "components/agenda/NotaInline.tsx": "nota ripulita",
};

function file(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return file(p);
    return /\.(tsx?|jsx?)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

test("dangerouslySetInnerHTML solo nei punti controllati", () => {
  const trovati = CARTELLE.flatMap((c) => file(join(RADICE, c)))
    .filter((p) => readFileSync(p, "utf8").includes("dangerouslySetInnerHTML"))
    .map((p) => p.slice(RADICE.length + 1).replaceAll("\\", "/"));
  assert.deepEqual(trovati.filter((p) => !(p in AMMESSI)), []);
});

test("la nota mostrata nella pagina passa dal filtro", () => {
  const sorgente = readFileSync(join(RADICE, "components/agenda/NotaInline.tsx"), "utf8");
  assert.match(sorgente, /pulisciNotaHtml\(contenutoIniziale\)/);
});

test("la risposta dell'assistente è resa come testo, non come HTML", () => {
  const sorgente = readFileSync(join(RADICE, "components/assistente/ParlaConRadar.tsx"), "utf8");
  assert.ok(!sorgente.includes("dangerouslySetInnerHTML"));
  assert.match(sorgente, /\{m\.testo\}/);
});
