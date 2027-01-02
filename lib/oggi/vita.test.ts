import { test } from "node:test";
import assert from "node:assert/strict";
import { conteggiUmori, giorniConCreatina, grigliaAnno, presiIl, statoIntegratori } from "./vita.ts";

test("griglia dell'anno: 12 mesi, giorni giusti, futuro e oggi", () => {
  const g = grigliaAnno(2028, [{ data: "2028-02-29", umore: 5, nota: null }], "2028-03-01");
  assert.equal(g.length, 12);
  assert.equal(g[1].giorni.length, 29);
  assert.equal(g[1].giorni[28].voce?.umore, 5);
  assert.ok(g[2].giorni[0].oggi);
  assert.ok(g[2].giorni[1].futuro);
});

test("conteggi per umore solo dell'anno chiesto", () => {
  const c = conteggiUmori(
    [
      { data: "2026-01-01", umore: 4, nota: null },
      { data: "2026-05-01", umore: 4, nota: null },
      { data: "2025-12-31", umore: 1, nota: null },
    ],
    2026
  );
  assert.deepEqual(c, { 1: 0, 2: 0, 3: 0, 4: 2, 5: 0 });
});

test("creatina: conta solo i giorni richiesti con la dose intera", () => {
  const voci = [
    { data: "2026-12-31", grammi: 5 },
    { data: "2027-01-01", grammi: 0 },
    { data: "2027-01-02", grammi: 5 },
    { data: "2027-01-03", grammi: 3 },
  ];
  assert.equal(giorniConCreatina(["2027-01-01", "2027-01-02", "2027-01-03"], voci), 1);
  assert.equal(giorniConCreatina(["2027-01-01"], []), 0);
});

test("integratori: cosa manca oggi, e col Massigen si salta il magnesio", () => {
  const p = (...ids: string[]) => presiIl("2027-01-02", ids.map((integratore) => ({ data: "2027-01-02", integratore, quantita: 1 })));
  assert.equal(statoIntegratori(p()).titolo, "Ancora da prendere");
  assert.equal(statoIntegratori(p("vitamine")).titolo, "Stasera il magnesio");
  assert.equal(statoIntegratori(p("magnesio")).titolo, "Mancano le vitamine");
  assert.equal(statoIntegratori(p("vitamine", "magnesio")).titolo, "Fatto per oggi");
  assert.equal(statoIntegratori(p("vitamine", "massigen")).saltaMagnesio, true);
  assert.match(statoIntegratori(p("massigen")).testo, /salta il magnesio/);
  assert.match(statoIntegratori(p("vitamine", "magnesio", "massigen")).testo, /ne basta uno/);
});

test("integratori: annullato (0) e altri giorni non contano", () => {
  const voci = [
    { data: "2027-01-02", integratore: "vitamine", quantita: 0 },
    { data: "2027-01-01", integratore: "magnesio", quantita: 1 },
  ];
  assert.deepEqual(presiIl("2027-01-02", voci), { vitamine: false, magnesio: false, massigen: false });
});
