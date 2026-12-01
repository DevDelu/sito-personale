import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const quota = Number(css.match(/border-color: color-mix\(in srgb, var\(--muted\) (\d+)%, var\(--background\)\)/)?.[1]) / 100;

type Rgb = number[];
const luminanza = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

for (const selettore of [".site-public", '[data-theme="dark"] .site-public']) {
  test(`${selettore}: il contorno dei campi si distingue dallo sfondo (almeno 3:1)`, () => {
    const blocco = css.split(`\n${selettore} {`)[1]?.split("}")[0] ?? "";
    const colore = (nome: string) => {
      const hex = blocco.match(new RegExp(`--${nome}:\\s*#([0-9a-f]{6})`, "i"))?.[1] ?? "";
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    };
    const sfondo = colore("background");
    const bordo = colore("muted").map((v, i) => v * quota + sfondo[i] * (1 - quota));
    const [alto, basso] = [luminanza(bordo), luminanza(sfondo)].sort((a, b) => b - a);
    const rapporto = (alto + 0.05) / (basso + 0.05);
    assert.ok(rapporto >= 3, `${rapporto.toFixed(2)}:1`);
  });
}
