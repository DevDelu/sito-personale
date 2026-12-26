import { test } from "node:test";
import assert from "node:assert/strict";
import { calcolaObiettivo, leggiScelte } from "./obiettivo.ts";

const base = { pesoKg: 80, altezzaCm: 180, eta: 30, sesso: "M" as const, percentuale: 10 };

test("l'obiettivo segue attività e fase", () => {
  // BMR = 800 + 1125 - 150 + 5 = 1780
  assert.deepEqual(calcolaObiettivo({ ...base, attivita: "sedentario", fase: "mantenimento" }), { bmr: 1780, tdee: 2136, targetKcal: 2136 });
  assert.equal(calcolaObiettivo({ ...base, attivita: "moderato", fase: "surplus" }).targetKcal, 3035);
  assert.equal(calcolaObiettivo({ ...base, attivita: "moderato", fase: "deficit" }).targetKcal, 2483);
  assert.equal(calcolaObiettivo({ ...base, sesso: "F", attivita: "sedentario", fase: "mantenimento" }).bmr, 1614);
});

test("le scelte del modulo valgono solo se esistono", () => {
  assert.deepEqual(leggiScelte("leggero", "surplus", "10"), { attivita: "leggero", fase: "surplus", percentuale: 10 });
  assert.deepEqual(leggiScelte("leggero", "mantenimento", "10"), { attivita: "leggero", fase: "mantenimento", percentuale: 0 });
  for (const [a, f, p] of [["", "surplus", "10"], ["leggero", "bulk", "10"], ["leggero", "deficit", "50"], ["leggero", "deficit", ""]])
    assert.equal(leggiScelte(a, f, p), null);
});
