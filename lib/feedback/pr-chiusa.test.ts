import { test } from "node:test";
import assert from "node:assert/strict";
import { toccatiDallaChiusura } from "./pr-chiusa.ts";

const righe = [{ pr_number: 10 }, { pr_number: 20 }, { pr_number: null }];

test("la chiusura di una PR superata non tocca i feedback passati a un'altra", () => {
  assert.deepEqual(toccatiDallaChiusura(righe, 10), [{ pr_number: 10 }, { pr_number: null }]);
  assert.deepEqual(toccatiDallaChiusura([{ pr_number: 20 }], 10), []);
});

test("senza numero di PR chiusa non filtra nulla", () => {
  assert.deepEqual(toccatiDallaChiusura(righe), righe);
});
