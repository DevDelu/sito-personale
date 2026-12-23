import { test } from "node:test";
import assert from "node:assert/strict";
import { fettaIn, fette, percento } from "./torta.ts";

test("le fette coprono tutto il giro e tengono la quota vera", () => {
  const f = fette([{ nome: "A", totale: 75 }, { nome: "B", totale: 25 }, { nome: "vuota", totale: 0 }]);
  assert.deepEqual(f.map((x) => [x.nome, x.da, x.a, x.quota]), [["A", 0, 0.75, 0.75], ["B", 0.75, 1, 0.25]]);
  assert.deepEqual(fette([]), []);
});

test("una categoria minuscola resta toccabile, ma la percentuale non cambia", () => {
  const f = fette([{ nome: "A", totale: 9999 }, { nome: "B", totale: 1 }]);
  assert.ok(f[1].a - f[1].da > 0.01);
  assert.equal(f[1].quota, 0.0001);
  assert.ok(Math.abs(f[1].a - 1) < 1e-9);
});

test("fetta sotto il dito: destra, basso, sinistra; il buco e l'esterno no", () => {
  const f = fette([{ nome: "A", totale: 1 }, { nome: "B", totale: 1 }]);
  assert.equal(fettaIn(0.8, 0, f), "A");
  assert.equal(fettaIn(-0.8, 0, f), "B");
  assert.equal(fettaIn(0.1, 0.1, f), null);
  assert.equal(fettaIn(2, 0, f), null);
});

test("percentuali in formato italiano", () => {
  assert.equal(percento(1, 3), "33,3%");
  assert.equal(percento(1, 0), "—");
});
