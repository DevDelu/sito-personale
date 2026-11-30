import { test } from "node:test";
import assert from "node:assert/strict";
import { campoVuotoNellaModifica } from "./modifica-in-blocco.ts";

const spenti = { durata_min: false, sensazione: false, note: false };
const vuoti = { durataMin: "", sensazione: null, note: "  " };

test("ogni campo spuntato e vuoto viene rifiutato", () => {
  for (const campo of ["durata_min", "sensazione", "note"] as const) {
    assert.ok(campoVuotoNellaModifica({ ...spenti, [campo]: true }, vuoti), campo);
  }
});

test("i campi non spuntati possono restare vuoti", () => {
  assert.equal(campoVuotoNellaModifica({ ...spenti, durata_min: true }, { ...vuoti, durataMin: "45" }), null);
});

test("durata zero è un valore scritto", () => {
  assert.equal(campoVuotoNellaModifica({ ...spenti, durata_min: true }, { ...vuoti, durataMin: "0" }), null);
});
