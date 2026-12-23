import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spezzaImporti } from "./importi-nel-testo.ts";

const importi = (testo: string) => spezzaImporti(testo).filter((p) => p.importo).map((p) => p.testo);

test("spezzaImporti: trova gli importi in euro nei formati comuni", () => {
  assert.deepEqual(importi("Spesa di 15 € al bar"), ["15 €"]);
  assert.deepEqual(importi("Aperitivo 12,50€ e cena € 30"), ["12,50€", "€ 30"]);
  assert.deepEqual(importi("Questo mese hai speso 1.234,56 euro"), ["1.234,56 euro"]);
  assert.deepEqual(importi("Saldo -€ 3.200,00"), ["-€ 3.200,00"]);
  assert.deepEqual(importi("Costa 40 eur."), ["40 eur"]);
});

test("spezzaImporti: il resto del messaggio resta testo normale", () => {
  const pezzi = spezzaImporti("Segno 15 € di benzina per domani alle 9");
  assert.equal(pezzi.map((p) => p.testo).join(""), "Segno 15 € di benzina per domani alle 9");
  assert.deepEqual(pezzi.filter((p) => !p.importo).map((p) => p.testo), ["Segno ", " di benzina per domani alle 9"]);
  assert.deepEqual(spezzaImporti("Ciao, cosa ti serve?"), [{ testo: "Ciao, cosa ti serve?", importo: false }]);
});

test("chat dell'assistente: i messaggi interi non hanno la classe importo", () => {
  const sorgente = readFileSync(new URL("../../components/assistente/ParlaConRadar.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(sorgente, /<p className=\{?[`"]importo/);
  assert.match(sorgente, /spezzaImporti/);
});
