import { test } from "node:test";
import assert from "node:assert/strict";
import { esitoInvio } from "./esito-invio.ts";

test("un errore restituito senza eccezione è un invio fallito", async () => {
  const error = { name: "validation_error", message: "rifiutato per a@example.org" };
  assert.deepEqual(await esitoInvio(async () => ({ error })), { ok: false, motivo: "validation_error" });
});

test("un'eccezione è un invio fallito", async () => {
  const esito = await esitoInvio(async () => {
    throw new TypeError("rete");
  });
  assert.deepEqual(esito, { ok: false, motivo: "TypeError" });
});

test("senza errore l'invio è riuscito", async () => {
  assert.deepEqual(await esitoInvio(async () => ({ error: null })), { ok: true });
});
