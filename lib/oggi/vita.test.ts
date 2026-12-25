import { test } from "node:test";
import assert from "node:assert/strict";
import { conteggiUmori, grigliaAnno } from "./vita.ts";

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
