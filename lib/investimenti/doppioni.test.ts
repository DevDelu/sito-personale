import { test } from "node:test";
import assert from "node:assert/strict";
import { daInserire, segnaDoppioni, type DatiTransazione } from "./doppioni.ts";

const t: DatiTransazione = { asset_id: "a", tipo: "buy", quantita: 2, prezzo_unitario: 10.5, data: "2026-01-10" };

test("reimportando lo stesso periodo le righe già salvate sono segnate", () => {
  const salvata = { ...t, quantita: "2.00000000", prezzo_unitario: "10.5000" };
  const [a, b] = segnaDoppioni([t, { ...t, data: "2026-01-11" }], [salvata]);
  assert.equal(a.doppione, true);
  assert.equal(b.doppione, false);
});

test("due eseguiti identici: se ne è salvato uno, l'altro resta da importare", () => {
  const righe = segnaDoppioni([t, t], [t]);
  assert.deepEqual(righe.map((r) => r.doppione), [true, false]);
  assert.equal(daInserire([righe[1]], [t]).length, 1);
});

test("riprovare dopo un invio riuscito non inserisce di nuovo", () => {
  const righe = segnaDoppioni([t, t], []);
  assert.equal(daInserire(righe, []).length, 2);
  assert.equal(daInserire(righe, [t, t]).length, 0);
});

test("un doppione scelto a mano passa", () => {
  const [riga] = segnaDoppioni([t], [t]);
  assert.equal(daInserire([riga], [t]).length, 1);
  assert.equal(daInserire([riga], [t, t]).length, 0);
});

test("prezzo mancante e prezzo zero non sono la stessa cosa", () => {
  const [riga] = segnaDoppioni([{ ...t, prezzo_unitario: null }], [{ ...t, prezzo_unitario: 0 }]);
  assert.equal(riga.doppione, false);
});
