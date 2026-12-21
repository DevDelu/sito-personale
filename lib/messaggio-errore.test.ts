import { test } from "node:test";
import assert from "node:assert/strict";
import { ERRORE_RETE, messaggioErrore } from "./messaggio-errore.ts";

test("un errore di rete diventa il messaggio in italiano", () => {
  assert.equal(messaggioErrore(new TypeError("Load failed")), ERRORE_RETE);
  assert.equal(messaggioErrore(new TypeError("Failed to fetch")), ERRORE_RETE);
});

test("l'errore dell'API resta com'è", () => {
  assert.equal(messaggioErrore(new Error("Categoria già presente.")), "Categoria già presente.");
});
