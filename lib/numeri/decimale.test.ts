import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import {
  PATTERN_DECIMALE,
  PATTERN_EURO,
  PATTERN_EURO_O_ZERO,
  PATTERN_POSITIVO,
  decimaleSalvabile,
  leggiDecimale,
  scriviDecimale,
} from "./decimale.ts";

// Come il browser: tutto il valore, flag v.
const passa = (pattern: string, v: string) => new RegExp(`^(?:${pattern})$`, "v").test(v);

test("virgola e punto danno lo stesso numero", () => {
  assert.equal(leggiDecimale("12,50"), 12.5);
  assert.equal(leggiDecimale("12.50"), 12.5);
  assert.equal(leggiDecimale(" 7 "), 7);
  assert.equal(leggiDecimale(",5"), 0.5);
});

test("vuoto e testi non validi sono null, mai un importo sbagliato", () => {
  for (const t of ["", ",", "abc", "1.234,56", "12,5,", "12 €"]) assert.equal(leggiDecimale(t), null);
  assert.ok(decimaleSalvabile(""));
  assert.ok(!decimaleSalvabile("1.234,56"));
});

test("andata e ritorno con la virgola", () => {
  assert.equal(scriviDecimale(12.5), "12,5");
  assert.equal(leggiDecimale(scriviDecimale(1234.56)), 1234.56);
});

test("il modulo accetta la virgola e ferma i valori sbagliati", () => {
  for (const v of ["12,50", "12.50", "12", "0,01", ",5"]) assert.ok(passa(PATTERN_EURO, v), v);
  for (const v of ["0", "0,00", "-3", "12,345", "1.234,56", "abc", ","]) assert.ok(!passa(PATTERN_EURO, v), v);
  assert.ok(passa(PATTERN_EURO_O_ZERO, "0"));
  assert.ok(!passa(PATTERN_EURO_O_ZERO, "1,234"));
  assert.ok(passa(PATTERN_POSITIVO, "33,333"));
  assert.ok(!passa(PATTERN_POSITIVO, "0"));
  assert.ok(passa(PATTERN_DECIMALE, "22,5"));
});

test("nessun campo decimale torna a type=number", () => {
  for (const radice of ["app/(private)", "components"]) {
    for (const f of readdirSync(radice, { recursive: true, encoding: "utf8" })) {
      if (!f.endsWith(".tsx") || f.includes("CalcolatoreRischio")) continue;
      const testo = readFileSync(`${radice}/${f}`, "utf8");
      assert.doesNotMatch(testo, /type="number"\s+inputMode="decimal"/, f);
    }
  }
});
