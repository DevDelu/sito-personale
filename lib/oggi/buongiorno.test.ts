import { test } from "node:test";
import assert from "node:assert/strict";
import { componiBuongiorno } from "./buongiorno.ts";

const vuoto = { agenda: null, perGiorno: null, budgetSuperato: false, inScadenza: [], nonTrovati: 0 };

test("niente da dire, niente notifica", () => {
  assert.equal(componiBuongiorno(vuoto), null);
});

test("agenda, budget, scadenze e pagamenti mancanti in una frase sola", () => {
  const m = componiBuongiorno({
    agenda: { title: "Agenda di oggi", body: "Oggi hai 2 eventi. Il primo: Stand-up, alle 09:30." },
    perGiorno: 25.6,
    budgetSuperato: false,
    inScadenza: ["Luce", "Netflix", "Iliad"],
    nonTrovati: 1,
  });
  assert.equal(m?.title, "Buongiorno");
  assert.match(m!.body, /^Oggi hai 2 eventi\. .*Budget: 26\s€ al giorno\. In scadenza: Luce, Netflix e altri 1\. Un pagamento atteso/);
});

test("budget superato", () => {
  assert.equal(componiBuongiorno({ ...vuoto, perGiorno: 0, budgetSuperato: true })?.body, "Budget del mese superato.");
});
