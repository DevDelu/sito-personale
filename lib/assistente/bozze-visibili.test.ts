import { test } from "node:test";
import assert from "node:assert/strict";
import { bozzeDaChiudere, esitoSenzaBozze, idBozzeValidi } from "./bozze-visibili.ts";

const inAttesa = [{ id: "persa" }, { id: "vista" }];

test("in voce si confermano solo le bozze viste", () => {
  assert.deepEqual(bozzeDaChiudere(inAttesa, "conferma", "voce", ["vista"]), [{ id: "vista" }]);
  assert.deepEqual(bozzeDaChiudere(inAttesa, "conferma", "voce", []), []);
});

test("annulla e Telegram restano come prima", () => {
  assert.equal(bozzeDaChiudere(inAttesa, "annulla", "voce", []).length, 2);
  assert.equal(bozzeDaChiudere(inAttesa, "conferma", "telegram", []).length, 2);
});

test("dal browser passano solo id ben formati", () => {
  const id = "3f2b1c9a-0000-4000-8000-123456789abc";
  assert.deepEqual(idBozzeValidi(JSON.stringify([id, "x", 4])), [id]);
  assert.deepEqual(idBozzeValidi("{no"), []);
  assert.deepEqual(idBozzeValidi('{"a":1}'), []);
});

test("fa ripetere il movimento solo se resta una proposta mai vista", () => {
  const ripeti = /chiedigli di ripetere/;
  assert.match(esitoSenzaBozze([], true).nota, ripeti);
  // Già salvata (risposta persa, bottone) o niente in attesa: ripetere duplica.
  assert.doesNotMatch(esitoSenzaBozze(["prova: confermata"], true).nota, ripeti);
  assert.doesNotMatch(esitoSenzaBozze([], false).nota, ripeti);
  assert.equal("nessun_movimento_salvato" in esitoSenzaBozze([], false), false);
});
