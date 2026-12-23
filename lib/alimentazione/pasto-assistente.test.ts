import { test } from "node:test";
import assert from "node:assert/strict";
import { calcolaVoce, pastoMancante, riepilogoPasto, momentoDallOra, trovaNelCatalogo, type AlimentoCatalogo, type VocePasto } from "./pasto-assistente.ts";

const catalogo: AlimentoCatalogo[] = [
  { id: "p", nome: "Pasta di semola", kcal_100g: 350, proteine_100g: 12, carboidrati_100g: 72, grassi_100g: 1.5 },
  { id: "y", nome: "Yogurt greco", kcal_100g: 97, proteine_100g: 9, carboidrati_100g: 4, grassi_100g: 5 },
  { id: "u", nome: "Uova", kcal_100g: 143, proteine_100g: 13, carboidrati_100g: 1, grassi_100g: 10 },
];

test("trova nel catalogo per nome esatto, senza accenti e per contenuto", () => {
  assert.equal(trovaNelCatalogo("yogurt greco", catalogo)?.id, "y");
  assert.equal(trovaNelCatalogo("uova strapazzate", catalogo)?.id, "u");
  assert.equal(trovaNelCatalogo("mela", catalogo), null);
});

test("dal catalogo calcola dai valori per 100 g, fuori catalogo usa le stime", () => {
  const a = calcolaVoce({ alimento: "pasta di semola", grammi: 80 }, catalogo) as VocePasto;
  assert.deepEqual([a.kcal, a.proteine_g, a.carboidrati_g, a.alimento_id, a.stimata], [280, 9.6, 57.6, "p", false]);
  const b = calcolaVoce({ alimento: "Mela", grammi: 150, kcal: 78, carboidrati: 20 }, catalogo) as VocePasto;
  assert.deepEqual([b.kcal, b.carboidrati_g, b.alimento_id, b.stimata], [78, 20, null, true]);
  assert.ok("errore" in calcolaVoce({ alimento: "Mela", grammi: 150 }, catalogo));
  assert.ok("errore" in calcolaVoce({ alimento: "Pasta", grammi: 0 }, catalogo));
});

test("riepilogo e tipo dall'ora", () => {
  const v = calcolaVoce({ alimento: "Uova", grammi: 100 }, catalogo) as VocePasto;
  assert.match(riepilogoPasto("pranzo", "2026-12-22", [v]), /^🍽️ Pranzo: 143 kcal\n• Uova 100 g — 143 kcal\n📅 2026-12-22$/);
  assert.equal(momentoDallOra(8), "colazione");
  assert.equal(momentoDallOra(11), "spuntino-mattina");
  assert.equal(momentoDallOra(13), "pranzo");
  assert.equal(momentoDallOra(16.5), "spuntino-pomeriggio");
  assert.equal(momentoDallOra(20), "cena");
});

test("pasto mancante: spuntini distinti dall'ora di registrazione", () => {
  const ora = (iso: string) => Number(iso.slice(11, 13));
  const pasti = [
    { tipo_pasto: "pranzo", created_at: "2026-12-22T13:00:00" },
    { tipo_pasto: "spuntino", created_at: "2026-12-22T11:05:00" },
  ];
  assert.equal(pastoMancante("pranzo", pasti, ora), false);
  assert.equal(pastoMancante("cena", pasti, ora), true);
  assert.equal(pastoMancante("spuntino-mattina", pasti, ora), false);
  assert.equal(pastoMancante("spuntino-pomeriggio", pasti, ora), true);
});
