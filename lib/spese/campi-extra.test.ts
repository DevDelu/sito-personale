import { test } from "node:test";
import assert from "node:assert/strict";
import { campiExtra } from "./campi-extra.ts";

const valori = { nominativo: "Nome prova", dettaglio: "Dettaglio prova" };

test("i campi non mostrati non finiscono nella modifica", () => {
  assert.deepEqual(campiExtra({ nominativo: false, dettaglio: false }, valori), {});
});

test("un campo mostrato si salva, anche quando viene svuotato", () => {
  assert.deepEqual(campiExtra({ nominativo: true, dettaglio: false }, valori), { nominativo: "Nome prova" });
  assert.deepEqual(campiExtra({ nominativo: false, dettaglio: true }, { ...valori, dettaglio: "" }), { dettaglio: null });
});
