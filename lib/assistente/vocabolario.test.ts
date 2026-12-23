import { test } from "node:test";
import assert from "node:assert/strict";
import { nomePronunciabile, ripeteSuggerimento, suggerimentoTrascrizione, testoDaSegmenti } from "./vocabolario.ts";

test("nomi: puliti dai codici della banca, scartati quelli che nessuno dice", () => {
  assert.equal(nomePronunciabile("Sum Up *Bar Centrale Srl"), "Bar Centrale");
  assert.equal(nomePronunciabile("BAR ROMA S.R.L."), "BAR ROMA");
  assert.equal(nomePronunciabile("Autostrada (2)"), "Autostrada");
  assert.equal(nomePronunciabile("Pv0437"), null);
  assert.equal(nomePronunciabile("Addebito diretto disposto"), null);
});

test("suggerimento: sotto il limite, senza doppioni, con l'ultima risposta in fondo", () => {
  const s = suggerimentoTrascrizione(["Conad", "conad", ...Array.from({ length: 200 }, (_, i) => `Negozio${i}`)], "x".repeat(500) + " Vuoi confermare?");
  assert.ok(s.length <= 600);
  assert.equal(s.match(/conad/gi)?.length, 1);
  assert.ok(s.endsWith("Vuoi confermare?"));
  assert.ok(!suggerimentoTrascrizione([]).includes("Parole:"));
});

test("suggerimento ripetuto nel silenzio: scartato, le frasi vere no", () => {
  const s = suggerimentoTrascrizione(["Conad", "Mandarino", "Pollo"]);
  assert.equal(ripeteSuggerimento("Registra pasti, spese in euro, eventi in agenda.", s), true);
  assert.equal(ripeteSuggerimento("Conad", s), false);
  assert.equal(ripeteSuggerimento("ho speso dieci euro alla Conad", s), false);
});

test("segmenti: via solo quelli senza voce e incerti", () => {
  assert.equal(
    testoDaSegmenti([
      { text: " Ho mangiato", no_speech_prob: 0.7, avg_logprob: -0.2 },
      { text: " un mandarino.", no_speech_prob: 0.01, avg_logprob: -1.3 },
      { text: " Grazie a tutti.", no_speech_prob: 0.9, avg_logprob: -1.4 },
    ]),
    "Ho mangiato un mandarino."
  );
});
