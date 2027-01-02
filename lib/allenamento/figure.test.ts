import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MOVIMENTI, disegna, risolvi } from "./figure.ts";
import { CONSIGLI, figuraDi } from "./consigli.ts";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test("mani e piedi arrivano dove devono, niente sotto il pavimento", () => {
  for (const [k, m] of Object.entries(MOVIMENTI)) {
    if (!m.f) continue;
    for (let t = 0; t < 12; t += 0.05) {
      const q = m.f(t);
      if (!q.fr) assert.ok(Math.abs(dist(q.s, q.h) - 46) < 1.5, `${k}: busto a ${t.toFixed(2)}`);
      risolvi(q).forEach((j, i) => {
        assert.ok(dist(j.W, q.a[i]) < 1, `${k}: mano a ${t.toFixed(2)}`);
        assert.ok(dist(j.N, q.f[i]) < 1, `${k}: piede a ${t.toFixed(2)}`);
        for (const p of [j.E, j.W, j.K, j.N]) assert.ok(p[1] < 166, `${k}: sotto terra a ${t.toFixed(2)}`);
      });
    }
  }
});

test("ogni movimento si disegna senza numeri rotti e ha i consigli", () => {
  for (const k of Object.keys(MOVIMENTI)) {
    for (let t = 0; t < 12; t += 0.25) assert.doesNotMatch(disegna(k, t), /NaN|undefined/, k);
    assert.ok((CONSIGLI[k]?.length ?? 0) >= 3, `${k}: consigli`);
  }
});

test("ogni esercizio delle schede nuove ha la sua figura", () => {
  const sql = readFileSync(join(import.meta.dirname, "../../supabase/052_allenamenti_guidati.sql"), "utf8");
  const nomi = [...sql.matchAll(/^ {2}\('(?:[^']|'')+', \d+, '(?:[^']|'')+', '((?:[^']|'')+)'/gm)].map((m) => m[1].replaceAll("''", "'"));
  assert.ok(nomi.length > 70);
  assert.deepEqual(nomi.filter((n) => !figuraDi(n)), []);
});
