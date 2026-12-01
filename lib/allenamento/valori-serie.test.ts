import { test } from "node:test";
import assert from "node:assert/strict";
import { valoriIniziali } from "./valori-serie.ts";

const target = { target_rip_min: 8, target_rip_max: 12, target_peso: 20 };

test("prima serie: si parte dal target della scheda", () => {
  assert.deepEqual(valoriIniziali(target), { rip: "12", peso: "20" });
});

test("serie successive: restano i valori appena usati", () => {
  assert.deepEqual(valoriIniziali(target, { rip_effettive: 9, peso_effettivo: 22.5 }), { rip: "9", peso: "22.5" });
});

test("un campo lasciato vuoto resta vuoto, lo zero resta zero", () => {
  assert.deepEqual(valoriIniziali(target, { rip_effettive: 10, peso_effettivo: null }), { rip: "10", peso: "" });
  assert.deepEqual(valoriIniziali(target, { rip_effettive: 10, peso_effettivo: 0 }), { rip: "10", peso: "0" });
});
