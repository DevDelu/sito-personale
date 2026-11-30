import { test } from "node:test";
import assert from "node:assert/strict";
import { righeDaTemplate } from "./righe-pasto.ts";
import type { Alimento } from "./types.ts";

const riso = {
  id: "riso",
  nome: "Riso",
  kcal_100g: 350,
  proteine_100g: 7,
  carboidrati_100g: 78,
  grassi_100g: 0.6,
} as Alimento;
const quando = { data: "2026-01-10", tipoPasto: "pranzo" as const };

test("una riga per voce, con kcal e macro in proporzione ai grammi", () => {
  const [r] = righeDaTemplate([{ alimento_id: "riso", quantita_g: 80 }], [riso], quando);
  assert.equal(r.kcal, 280);
  assert.equal(r.proteine_g, 5.6);
  assert.equal(r.carboidrati_g, 62.4);
  assert.equal(r.grassi_g, 0.5);
  assert.equal(r.tipo_pasto, "pranzo");
});

test("se manca un alimento non esce nessuna riga", () => {
  assert.throws(() =>
    righeDaTemplate(
      [
        { alimento_id: "riso", quantita_g: 80 },
        { alimento_id: "sparito", quantita_g: 10 },
      ],
      [riso],
      quando
    )
  );
});

test("l'ordine del template resta quello anche con un insert unico", () => {
  const voce = { alimento_id: "riso", quantita_g: 10 };
  const righe = righeDaTemplate([voce, voce], [riso], quando, 0);
  assert.deepEqual(righe.map((r) => r.created_at), ["1970-01-01T00:00:00.000Z", "1970-01-01T00:00:00.001Z"]);
});
