import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SCRIPT_CENTRO_AVVIO, SPLASH_IPHONE, percorsoSplash, mediaSplash } from "./splash.ts";

test("ogni schermata di avvio dichiarata ha il suo file in public/", () => {
  for (const s of SPLASH_IPHONE) {
    assert.ok(existsSync(`public${percorsoSplash(s)}`), percorsoSplash(s));
  }
});

test("la media query indica larghezza, altezza e densità", () => {
  const m = mediaSplash({ w: 390, h: 844, dpr: 3 });
  assert.match(m, /device-width: 390px/);
  assert.match(m, /device-height: 844px/);
  assert.match(m, /pixel-ratio: 3/);
});

// 22/12/2026: all'avvio il logo appariva ~30pt più in alto dell'immagine statica e
// scendeva, perché iOS all'inizio dà alla pagina un'altezza senza la barra di stato.
test("l'avvio animato si centra sullo schermo, non sull'altezza della pagina", () => {
  const variabili: Record<string, string> = {};
  const prova = (standalone: boolean, verticale: boolean) => {
    for (const k of Object.keys(variabili)) delete variabili[k];
    const doc = { documentElement: { style: { setProperty: (k: string, v: string) => (variabili[k] = v) } } };
    new Function("navigator", "matchMedia", "document", "screen", "innerHeight", SCRIPT_CENTRO_AVVIO)({ standalone }, () => ({ matches: verticale }), doc, { height: 852 }, 793);
    return { ...variabili };
  };
  assert.deepEqual(prova(true, true), { "--avvio-centro": "426px", "--avvio-altezza": "852px", "--avvio-sopra": "59px" });
  assert.deepEqual(prova(false, true), {});
  assert.deepEqual(prova(true, false), {});
});
