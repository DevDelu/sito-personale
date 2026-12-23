import { test } from "node:test";
import assert from "node:assert/strict";
import { componiBuongiorno } from "./buongiorno.ts";

const vuoto = { agenda: null, inScadenza: [], nonTrovati: 0 };

test("niente da dire, niente notifica", () => {
  assert.equal(componiBuongiorno(vuoto), null);
});

test("agenda, scadenze e pagamenti mancanti in una frase sola", () => {
  const m = componiBuongiorno({
    agenda: { title: "Agenda di oggi", body: "Oggi hai 2 eventi. Il primo: Stand-up, alle 09:30." },
    inScadenza: ["Luce", "Netflix", "Iliad"],
    nonTrovati: 1,
  });
  assert.equal(m?.title, "Buongiorno");
  assert.match(m!.body, /^Oggi hai 2 eventi\. .*In scadenza: Luce, Netflix e altri 1\. Un pagamento atteso/);
});
