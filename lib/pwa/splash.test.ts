import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SCRIPT_CENTRO_AVVIO, spazioSopra, SPLASH_IPHONE, percorsoSplash, mediaSplash } from "./splash.ts";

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

// 22 e 23/12/2026: all'avvio il logo saltava rispetto all'immagine statica, perché iOS
// nei primi istanti dà alla pagina altezza e safe-area provvisorie.
test("l'avvio animato si centra sullo schermo, mai su misure provvisorie della pagina", () => {
  const variabili: Record<string, string> = {};
  const prova = (standalone: boolean, verticale: boolean, salvato: string | null) => {
    for (const k of Object.keys(variabili)) delete variabili[k];
    const doc = { documentElement: { style: { setProperty: (k: string, v: string) => (variabili[k] = v) } } };
    new Function("navigator", "matchMedia", "document", "screen", "innerHeight", "localStorage", SCRIPT_CENTRO_AVVIO)({ standalone }, () => ({ matches: verticale }), doc, { height: 852 }, 793, { getItem: () => salvato });
    return { ...variabili };
  };
  assert.deepEqual(prova(true, true, null), { "--avvio-centro": "426px", "--avvio-altezza": "852px", "--avvio-sopra": "0px", "--pagina-altezza": "852px" });
  assert.equal(prova(true, true, "59")["--avvio-sopra"], "59px");
  // La card della home si misura sulla pagina, non sullo schermo intero.
  assert.equal(prova(true, true, "59")["--pagina-altezza"], "793px");
  assert.deepEqual(prova(false, true, "59"), {});
  assert.deepEqual(prova(true, false, "59"), {});
});

test("lo spazio sopra la pagina conta solo se la pagina comincia sotto l'ora", () => {
  assert.equal(spazioSopra(852, 793, 0), 59);
  assert.equal(spazioSopra(852, 852, 59), 0);
  assert.equal(spazioSopra(852, 793, 59), 0);
  assert.equal(spazioSopra(852, 500, 0), 0); // tastiera aperta
});
