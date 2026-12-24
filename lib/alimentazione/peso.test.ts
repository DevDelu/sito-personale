import { test } from "node:test";
import assert from "node:assert/strict";
import { leggiPeso } from "./peso.ts";

test("il peso si scrive con la virgola o col punto", () => {
  assert.equal(leggiPeso("72,4"), 72.4);
  assert.equal(leggiPeso("72.4"), 72.4);
  assert.equal(leggiPeso(" 72 "), 72);
  assert.equal(leggiPeso("72,"), 72);
  assert.equal(leggiPeso("72,45 kg"), 72.5);
});

test("quello che non è un peso si rifiuta", () => {
  for (const no of ["", "abc", "7", "7,2", "724", "72,4,1", "-72", "1e2"]) assert.equal(leggiPeso(no), null);
});
