import { test } from "node:test";
import assert from "node:assert/strict";
import { conStessoNome, modelloLetterale } from "./stesso-nome.ts";

test("i jolly di ilike diventano caratteri normali", () => {
  assert.equal(modelloLetterale("Yogurt 0%"), "Yogurt 0\\%");
  assert.equal(modelloLetterale("a_b\\c"), "a\\_b\\\\c");
});

test("vale solo il nome identico, a parte le maiuscole", () => {
  const righe = [{ nome: "Yogurt 0% fragola" }, { nome: "YOGURT 0%" }];
  assert.equal(conStessoNome(righe, "Yogurt 0%"), righe[1]);
  assert.equal(conStessoNome([righe[0]], "Yogurt 0%"), null);
});
