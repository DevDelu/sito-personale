import { test } from "node:test";
import assert from "node:assert/strict";
import { pannelloTrascinabile } from "./sheet-trascinamento.ts";

test("un pannello che ci sta tutto si chiude trascinandolo", () => {
  assert.equal(pannelloTrascinabile(true, 400, 400), true);
  assert.equal(pannelloTrascinabile(true, 401, 400), true);
});

test("un pannello lungo deve scorrere col dito, niente trascinamento", () => {
  assert.equal(pannelloTrascinabile(true, 900, 600), false);
});

test("su desktop non si trascina mai", () => {
  assert.equal(pannelloTrascinabile(false, 400, 400), false);
});
