import { test } from "node:test";
import assert from "node:assert/strict";
import { inEuro, simboloCambio, storicoInEuro, valutaYahoo } from "./cambio.ts";
import { gruppoPortafoglio } from "./gruppi.ts";

test("prezzo in dollari convertito in euro", () => {
  assert.equal(inEuro(135.3511, 1.0632), 127.305399);
  assert.equal(simboloCambio("USD"), "EURUSD=X");
  assert.throws(() => inEuro(100, 0));
});

test("Londra in pence, valute assenti rifiutate", () => {
  assert.deepEqual(valutaYahoo("GBp"), { codice: "GBP", divisore: 100 });
  assert.deepEqual(valutaYahoo("EUR"), { codice: "EUR", divisore: 1 });
  assert.throws(() => valutaYahoo(undefined));
});

test("storico: ogni giorno col suo cambio, nei buchi l'ultimo prima", () => {
  const cambi = [{ data: "2026-11-12", prezzo: 1.25 }, { data: "2026-11-09", prezzo: 1 }];
  const quote = ["2026-11-08", "2026-11-10", "2026-11-12", "2026-11-13"].map((data) => ({ data, prezzo: 100 }));
  assert.deepEqual(storicoInEuro(quote, cambi).map((q) => q.prezzo), [100, 100, 80, 80]);
  assert.throws(() => storicoInEuro(quote, []));
});

test("le azioni hanno il loro gruppo, non stanno più tra gli ETF", () => {
  assert.deepEqual(["stock", "etf", "indice", "etc", "crypto"].map((t) => gruppoPortafoglio(t as never)), ["azioni", "etf", "etf", "etc", "crypto"]);
});
