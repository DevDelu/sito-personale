import { test } from "node:test";
import assert from "node:assert/strict";
import { saltaGiaImportate } from "./salta-gia-importate.ts";

test("riprovando, le righe già entrate non si inseriscono di nuovo", () => {
  const righe = [{ id: 1, duplicato: false }, { id: 2, duplicato: false }];
  const { daInserire, saltate } = saltaGiaImportate(righe, [true, false]);
  assert.deepEqual(daInserire.map((r) => r.id), [2]);
  assert.equal(saltate, 1);
});

test("un doppione scelto a mano passa; due righe uguali nuove passano entrambe", () => {
  assert.equal(saltaGiaImportate([{ duplicato: true }], [true]).daInserire.length, 1);
  assert.equal(saltaGiaImportate([{ duplicato: false }, { duplicato: false }], [false, false]).daInserire.length, 2);
});
