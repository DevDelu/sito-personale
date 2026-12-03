import { test } from "node:test";
import assert from "node:assert/strict";
import { messaggioEliminazione } from "./messaggio-eliminazione.ts";

test("il vincolo sullo storico diventa una frase comprensibile, gli altri errori restano", () => {
  assert.match(messaggioEliminazione({ code: "23503", message: "violates foreign key" }), /storico/);
  assert.equal(messaggioEliminazione({ message: "altro" }), "altro");
});
