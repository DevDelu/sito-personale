import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DEFAULT_ACCENT, QUOTA_ACCENTO_TESTO } from "./progetti-theme.ts";

type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const luminanza = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasto = (a: Rgb, b: Rgb) => {
  const [alto, basso] = [luminanza(a), luminanza(b)].sort((x, y) => y - x);
  return (alto + 0.05) / (basso + 0.05);
};

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
function tema(selettore: string) {
  const blocco = css.split(`\n${selettore} {`)[1]?.split("}")[0];
  assert.ok(blocco, `blocco ${selettore} non trovato`);
  const colore = (nome: string) => rgb(blocco.match(new RegExp(`--${nome}:\\s*(#[0-9a-f]{6})`, "i"))![1]);
  return { sfondo: colore("background"), testo: colore("foreground") };
}

const cartella = new URL("../content/projects/", import.meta.url);
const accenti = new Set<string>(Object.values(DEFAULT_ACCENT));
const principali = new Set<string>([DEFAULT_ACCENT.primary]);
for (const file of readdirSync(cartella)) {
  const sorgente = readFileSync(new URL(file, cartella), "utf8");
  for (const m of sorgente.matchAll(/^\s+(primary|secondary|tertiary):\s*"(#[0-9a-f]{6})"/gim)) {
    accenti.add(m[2]);
    if (m[1] === "primary") principali.add(m[2]);
  }
}

for (const selettore of [".site-public", '[data-theme="dark"] .site-public']) {
  test(`casi studio, ${selettore}: il testo in tinta si legge`, () => {
    const { sfondo, testo } = tema(selettore);
    const rapporto = (accento: string) => {
      const mix = rgb(accento).map((v, i) => (v * QUOTA_ACCENTO_TESTO + testo[i] * (100 - QUOTA_ACCENTO_TESTO)) / 100) as Rgb;
      return contrasto(mix, sfondo);
    };
    // Il principale è usato anche nel testo piccolo (4,5:1); gli altri solo nei numeri grandi (3:1).
    for (const a of principali) assert.ok(rapporto(a) >= 4.5, `${a}: ${rapporto(a).toFixed(2)}:1`);
    for (const a of accenti) assert.ok(rapporto(a) >= 3, `${a}: ${rapporto(a).toFixed(2)}:1`);
  });
}
