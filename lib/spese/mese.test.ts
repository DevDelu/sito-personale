import { test } from "node:test";
import assert from "node:assert/strict";
import { calendario, impacchetta, infoMese, meseValido, perCategoria, type MovimentoMese } from "./mese.ts";

const m = (data: string, importo: number, categoria_id: string | null = "c1", nome = "Cibo"): MovimentoMese => ({
  id: data + importo,
  importo,
  data,
  titolo: "x",
  descrizione: null,
  categoria_id,
  categoria_nome: categoria_id ? nome : null,
  categoria_colore: categoria_id ? "var(--cat-cibo)" : null,
});

test("totali per categoria, senza categoria compresa, dal più grande", () => {
  const c = perCategoria([m("2026-12-01", 10), m("2026-12-02", 5.5), m("2026-12-02", 40, "c2", "Casa"), m("2026-12-03", 3, null)]);
  assert.deepEqual(c.map((x) => [x.nome, x.totale, x.n]), [["Casa", 40, 1], ["Cibo", 15.5, 2], ["Senza categoria", 3, 1]]);
});

test("info del mese e mese valido", () => {
  const i = infoMese("2026-01");
  assert.equal(i.fine, "2026-01-31");
  assert.equal(i.prima, "2025-12");
  assert.equal(i.dopo, "2026-02");
  assert.equal(infoMese("2028-02").giorni, 29);
  assert.equal(meseValido("2026-13", "2026-12-21"), "2026-12");
  assert.equal(meseValido("2027-01", "2026-12-21"), "2026-12");
  assert.equal(meseValido("2026-11", "2026-12-21"), "2026-11");
  assert.equal(meseValido(undefined, "2026-12-21"), "2026-12");
});

test("calendario: celle vuote prima del primo lunedì, intensità e giorni senza spese", () => {
  const c = calendario("2026-12", [m("2026-12-01", 10), m("2026-12-01", 10), m("2026-12-03", 5)], "2026-12-04");
  assert.equal(c.vuote, 1); // 1 dicembre 2026 è martedì
  assert.equal(c.celle.length, 31);
  assert.equal(c.celle[0].totale, 20);
  assert.equal(c.celle[2].intensita, 0.25);
  assert.equal(c.senzaSpese, 2); // 2 e 4 dicembre
  assert.ok(c.celle[4].futuro);
});

test("bolle: nessuna sovrapposizione e tutte nel riquadro", () => {
  const b = impacchetta(
    [10, 40, 25, 5, 90, 12, 3, 60].map((v, i) => ({ id: String(i), valore: v })),
    320,
    240
  );
  assert.equal(b.length, 8);
  for (const x of b) {
    assert.ok(x.x - x.r >= -0.5 && x.x + x.r <= 320.5 && x.y - x.r >= -0.5 && x.y + x.r <= 240.5, `fuori: ${x.id}`);
    for (const y of b) if (x !== y) assert.ok(Math.hypot(x.x - y.x, x.y - y.y) >= x.r + y.r - 0.5, `sovrapposte ${x.id} ${y.id}`);
  }
  assert.deepEqual(impacchetta([{ id: "a", valore: 0 }], 100, 100), []);
});
