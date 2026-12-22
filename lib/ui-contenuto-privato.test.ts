import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// Se un contenitore trattiene l'animazione, la tab bar copre i pulsanti dei fogli aperti lì dentro.
test("le animazioni d'ingresso non restano applicate a fine corsa", () => {
  const ingressi = [...css.matchAll(/--animate-(fade-in|scale-in|slide-up|slide-down|pop-in|count-up):([^;]*);/g)];
  assert.equal(ingressi.length, 6);
  for (const [, nome, valore] of ingressi) assert.match(valore, / backwards$/, nome);
});

// Le regole dei moduli CSS battono le classi di Tailwind: con md:hidden le pillole
// restavano visibili su desktop, sopra la pagina (22/12/2026).
test("le pillole di navigazione spariscono su desktop dal loro modulo CSS", () => {
  const nav = readFileSync(new URL("../components/oggi/vita.module.css", import.meta.url), "utf8");
  assert.match(nav, /@media \(min-width: 768px\) \{\s*\.nav \{\s*display: none;/);
});

// Il tema giorno non faceva nulla: i colori scuri valevano in entrambi i temi.
test("area privata: panna di giorno, nero solo con data-theme=dark", () => {
  assert.match(css, /\n\.app-shell \{\n  color-scheme: light;\n  --background: #f7f0e3;/);
  assert.match(css, /\n\[data-theme="dark"\] \.app-shell \{\n  color-scheme: dark;\n  --background: #0a0a0a;/);
});
