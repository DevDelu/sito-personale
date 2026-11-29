import { test } from "node:test";
import assert from "node:assert/strict";
import { saltaGiaImportate } from "./salta-gia-importate.ts";

const ora = (...v: [string, number][]) => v.map(([chiave, presenti]) => ({ chiave, presenti }));

test("riprovando, le righe già entrate non si inseriscono di nuovo", () => {
  const righe = [{ id: 1, presenti: 0 }, { id: 2, presenti: 0 }];
  const { daInserire, saltate } = saltaGiaImportate(righe, ora(["a", 1], ["b", 0]));
  assert.deepEqual(daInserire.map((r) => r.id), [2]);
  assert.equal(saltate, 1);
});

test("anche un doppione forzato a mano, se è già entrato col primo invio, non raddoppia", () => {
  assert.equal(saltaGiaImportate([{ presenti: 1 }], ora(["a", 2])).saltate, 1);
});

test("un doppione scelto a mano passa; due righe uguali nuove passano entrambe", () => {
  assert.equal(saltaGiaImportate([{ presenti: 1 }], ora(["a", 1])).saltate, 0);
  assert.equal(saltaGiaImportate([{ presenti: 0 }, { presenti: 0 }], ora(["a", 0], ["a", 0])).saltate, 0);
});

test("di due righe gemelle con una sola già entrata se ne salta una", () => {
  assert.equal(saltaGiaImportate([{ presenti: 0 }, { presenti: 0 }], ora(["a", 1], ["a", 1])).saltate, 1);
});
