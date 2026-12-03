import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroOVuoto } from "./openfoodfacts.ts";

test("un valore che manca resta vuoto, lo zero dichiarato resta zero", () => {
  assert.equal(numeroOVuoto(undefined), null);
  assert.equal(numeroOVuoto(""), null);
  assert.equal(numeroOVuoto("abc"), null);
  assert.equal(numeroOVuoto(0), 0);
  assert.equal(numeroOVuoto("12.5"), 12.5);
});
