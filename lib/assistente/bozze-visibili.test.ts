import { test } from "node:test";
import assert from "node:assert/strict";
import { bozzaDaSostituire, bozzeDaChiudere, esitoSenzaBozze, idBozzeValidi } from "./bozze-visibili.ts";

const inAttesa = [{ id: "persa" }, { id: "vista" }];

test("il modello non conferma mai: si salva solo col tocco su Conferma", () => {
  assert.deepEqual(bozzeDaChiudere(inAttesa, "conferma", "voce", ["vista", "persa"]), []);
  assert.deepEqual(bozzeDaChiudere(inAttesa, "conferma", "telegram", []), []);
});

test("annullare: in voce solo le bozze a schermo, su Telegram tutte", () => {
  assert.deepEqual(bozzeDaChiudere(inAttesa, "annulla", "voce", ["vista"]), [{ id: "vista" }]);
  assert.equal(bozzeDaChiudere(inAttesa, "annulla", "telegram", []).length, 2);
});

test("una correzione sostituisce l'ultima proposta dello stesso genere", () => {
  const b = [
    { id: "caffe", tipo: "spesa", created_at: "2026-12-23T10:00:00Z" },
    { id: "pranzo", tipo: "spesa", created_at: "2026-12-23T10:01:00Z" },
    { id: "cena", tipo: "pasto", created_at: "2026-12-23T10:02:00Z" },
    { id: "nuova", tipo: "spesa", created_at: "2026-12-23T10:03:00Z" },
  ];
  const tutte = b.map((x) => x.id);
  assert.equal(bozzaDaSostituire(b, "spesa", "voce", tutte, "nuova")?.id, "pranzo");
  // Spesa ed entrata sono la stessa card.
  assert.equal(bozzaDaSostituire(b, "entrata", "voce", tutte, "nuova")?.id, "pranzo");
  // In voce conta solo quello che Lorenzo ha a schermo.
  assert.equal(bozzaDaSostituire(b, "spesa", "voce", ["caffe"], "nuova")?.id, "caffe");
  assert.equal(bozzaDaSostituire(b, "evento", "voce", tutte, "nuova"), null);
  assert.equal(bozzaDaSostituire(b, "spesa", "telegram", [], "nuova")?.id, "pranzo");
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
