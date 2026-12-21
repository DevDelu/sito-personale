import { test } from "node:test";
import assert from "node:assert/strict";
import { prossimoDaFare } from "./avanzamento.ts";

const fatto = (p: string) => p === "fatto";

test("scavalca i passi già completi dopo quello corrente", () => {
  assert.equal(prossimoDaFare(["a", "fatto", "c"], 0, fatto), 2);
});

test("se dopo è tutto completo porta alla fine", () => {
  assert.equal(prossimoDaFare(["a", "fatto", "fatto"], 0, fatto), 3);
  assert.equal(prossimoDaFare(["a"], 0, fatto), 1);
});

test("senza passi completi avanza di uno", () => {
  assert.equal(prossimoDaFare(["a", "b", "c"], 1, fatto), 2);
});
