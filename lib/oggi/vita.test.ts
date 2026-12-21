import { test } from "node:test";
import assert from "node:assert/strict";
import { alMese, conteggiUmori, giorniSenzaSpese, grigliaAnno, progresso, serie, serieMassima, type Obiettivo } from "./vita.ts";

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

test("serie: conta fino a oggi o da ieri se oggi manca", () => {
  assert.equal(serie(["2026-12-19", "2026-12-20", "2026-12-21"], "2026-12-21"), 3);
  assert.equal(serie(["2026-12-19", "2026-12-20"], "2026-12-21"), 2);
  assert.equal(serie(["2026-12-18"], "2026-12-21"), 0);
  assert.equal(serieMassima(["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07"]), 3);
  assert.equal(serieMassima([]), 0);
});

test("giorni senza spese nel mese fino a oggi", () => {
  assert.equal(giorniSenzaSpese(["2026-12-01", "2026-12-03", "2026-11-30"], "2026-12-05"), 3);
});

const ob = (o: Partial<Obiettivo>): Obiettivo => ({
  id: "1",
  nome: "Vespa 125",
  tipo: "tappe",
  target: null,
  accumulato: 0,
  scadenza: null,
  completato_il: null,
  tappe: [],
  ...o,
});

test("progresso per tappe, risparmio e completato", () => {
  assert.equal(progresso(ob({ tappe: [{ id: "a", testo: "x", fatta: true }, { id: "b", testo: "y", fatta: false }] })), 0.5);
  assert.equal(progresso(ob({ tipo: "risparmio", target: 4000, accumulato: 1000 })), 0.25);
  assert.equal(progresso(ob({ tipo: "risparmio", target: 100, accumulato: 300 })), 1);
  assert.equal(progresso(ob({ completato_il: "2026-12-01" })), 1);
  assert.equal(progresso(ob({})), 0);
});

test("quanto mettere da parte al mese", () => {
  assert.equal(alMese(ob({ tipo: "risparmio", target: 4000, accumulato: 1000, scadenza: "2027-06-30" }), "2026-12-21"), 500);
  assert.equal(alMese(ob({ tipo: "risparmio", target: 4000, accumulato: 1000 }), "2026-12-21"), null);
  assert.equal(alMese(ob({ tipo: "risparmio", target: 100, accumulato: 200, scadenza: "2027-06-30" }), "2026-12-21"), 0);
});
